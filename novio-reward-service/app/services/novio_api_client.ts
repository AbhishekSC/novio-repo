/* eslint-disable @typescript-eslint/no-explicit-any */
import axios, { type AxiosInstance } from 'axios';
import env from '#start/env';

// Reverse-direction HTTP client: reward-service -> customer-api. Used only
// for the payment-gateway refund request the assignment worker makes when
// voucher fulfillment fails — Payment (Airpay/PayU) stays owned by
// customer-api, this service never calls the gateway directly.
export type InitiateNovioApiRefundPayloadType = {
  customerId: number;
  // Either identifier works — novio-api resolves by whichever is present,
  // preferring transactionId. orderId exists so this bridge also works for
  // a refund requested before a CustomerReward row (which carries the
  // numeric transactionId) has even been created.
  transactionId?: number;
  orderId?: string;
  refundReason?: string;
};

export type NovioApiRefundStatusResponseType = {
  transactionId: number;
  voucherId: string;
  title: string;
  amount: number;
  logo: string;
  refundStatus: 'SUCCESS' | 'FAILED' | 'INITIATED';
  refundInitiationDate: string;
};

// Payment stays owned by customer-api — this asks it to actually create the
// gateway transaction (Airpay/PayU) for a purchase reward-service is
// orchestrating locally. `voucher` is passed as plain resolved data (not a
// re-fetch) since reward-service already has it on hand from its own
// VoucherMaster lookup during this same purchase flow.
export type InitiatePaymentGatewayTransactionPayloadType = {
  customerId: number;
  voucher?: Record<string, unknown>;
  // OnArrival/booking migration: alternative to `voucher` — use when this
  // bridge call is for a flight-booking payment instead of a voucher
  // purchase. customer-api's RewardsService.initiateRewardServicePayment
  // branches on which one is present.
  bookingTransaction?: { id: number; amount: number };
  rewardsTransactionId: number;
  appVersion?: string;
};

export type InitiatePaymentGatewayTransactionResponseType = {
  paymentGateway: 'AIRPAY' | 'PAYU';
  initiateTransactionData: Record<string, unknown>;
  orderId: string;
  transactionId: number;
  // Present on an AIRPAY response (chmod) / PAYU response (enforcePaymentList)
  // — customer-api's existing purchaseRewardsVoucher() always spread these
  // through unconditionally (`...paymentInitiateResult`), so the response
  // contract here must too, byte-for-byte, even though reward-service itself
  // never reads them.
  chmod?: string;
  enforcePaymentList?: Record<string, unknown>[];
};

export type TierUpgradeBannerType = {
  asset?: string;
  description?: string;
  highlightedWords?: { text: string; color: string }[];
  brandOffers?: Record<string, unknown> | null;
};

export type CardTierSummaryType = {
  sbm: { cardIssued: boolean; creditCardThreshold: number | null };
  dcb: { cardIssued: boolean; creditCardThreshold: number | null };
  yesBank: { isCardIssued: boolean };
  iob: { isCardIssued: boolean; fdAmount: number | null };
  cardIssued: boolean;
  cardIssuedDate: string | null;
};

export type PaymentTransactionCachePayloadType = {
  transactionId: number;
  customerId: number;
  orderId: string;
  brandName: string | null;
  denomination: number | null;
  amount: number;
  productType: string;
  transactionStatus: string;
  modeOfPayment: string | null;
  isRefunded: boolean;
  meta: Record<string, any> | null;
  transactionDate: string | null;
};

class NovioApiClient {
  public async getRecentTransactions(since?: string): Promise<PaymentTransactionCachePayloadType[]> {
    const qs = since ? `?since=${encodeURIComponent(since)}` : '';
    const response = await this.client.get(`/payment-api/v1/transactions/recent${qs}`);
    if (response.status !== 200) {
      throw new Error(`Failed to fetch recent transactions: ${response.status} ${response.statusText}`);
    }
    return response.data.data;
  }

  private _client?: AxiosInstance;

  // Lazy, same reason as every other cross-service client in this
  // service — Env isn't available during static scans like manifest generation.
  private get client(): AxiosInstance {
    if (!this._client) {
      this._client = axios.create({
        baseURL: env.get('NOVIO_API_BASE_URL'),
        headers: { 'x-api-key': env.get('NOVIO_API_KEY').release() },
        validateStatus: () => true,
        // Every other HTTP client in this service (Hubble/Edenred/Qwikcilver,
        // the OnArrival outbound service) sets an explicit timeout — this was
        // the one exception, with no timeout at all, so a stalled novio-api
        // would hang reward-service's request indefinitely. 10s (not the
        // 20-30s used for external partner APIs) since this is an in-network
        // service-to-service call.
        timeout: 10000,
      });
    }
    return this._client;
  }

  public async initiateVoucherRefund(
    payload: InitiateNovioApiRefundPayloadType,
  ): Promise<NovioApiRefundStatusResponseType> {
    const response = await this.client.post('/reward-service/v1/vouchers/refund', payload);
    if (response.status >= 400) {
      throw new Error(response.data?.message ?? 'Failed to initiate novio-api payment refund');
    }
    return response.data;
  }

  public async initiatePaymentGatewayTransaction(
    payload: InitiatePaymentGatewayTransactionPayloadType,
  ): Promise<InitiatePaymentGatewayTransactionResponseType> {
    const response = await this.client.post('/reward-service/v1/payment/initiate', payload);
    if (response.status >= 400) {
      throw new Error(response.data?.message ?? 'Failed to initiate payment gateway transaction via novio-api');
    }
    return response.data;
  }

  // No longer called — the voucher-assignment trigger event now carries
  // customerName/mobileNumber directly (see VoucherAssignmentTriggerPayloadType
  // in voucher_assignment_service.ts), persisted onto RewardsAssignmentQueueLog
  // so retries never need this re-fetched either. Kept for reference only.
  // public async getCustomerProfile(customerId: number): Promise<{ fullName: string; mobile: string | null }> {
  //   const response = await this.client.get(`/reward-service/v1/customers/${customerId}/profile`);
  //   if (response.status >= 400) {
  //     return { fullName: '', mobile: null };
  //   }
  //   return response.data;
  // }

  // Re-fetched fresh on every pricing-tier resolution — these bank-card
  // lead-detail records are written from dozens of scattered call sites
  // across novio-api's lender integrations, so a synced local cache risks
  // silently going stale if a write site is ever missed. Same reasoning as
  // getCustomerProfile above.
  public async getCardTierSummary(customerId: number): Promise<CardTierSummaryType> {
    const response = await this.client.get(`/reward-service/v1/customers/${customerId}/card-tier`);
    if (response.status >= 400) {
      return {
        sbm: { cardIssued: false, creditCardThreshold: null },
        dcb: { cardIssued: false, creditCardThreshold: null },
        yesBank: { isCardIssued: false },
        iob: { isCardIssued: false, fdAmount: null },
        cardIssued: false,
        cardIssuedDate: null,
      };
    }
    return response.data;
  }

  // Queues the real cash refund (Kafka job -> Airpay/PayU refund API call) —
  // that execution plumbing stays owned by customer-api.
  public async queuePaymentRefund(payload: {
    customerId: number;
    bookingTransactionId: number;
    transactionId: number;
    refundReference: string;
    requestedAmount: number;
    paymentGateway?: string;
  }): Promise<{ paymentRefundRequestLogId: number }> {
    const response = await this.client.post('/reward-service/v1/payment/refund-request', payload);
    if (response.status >= 400) {
      throw new Error(response.data?.message ?? 'Failed to queue payment refund via novio-api');
    }
    return response.data;
  }

  // Live lookup of the customer's currently-registered device — restores the
  // original BookingsPaymentService.getPaymentStatus behavior of preferring
  // the customer's CURRENT device over whatever was frozen into the
  // booking's own meta at creation time.
  public async getCustomerDevice(customerId: number): Promise<{ deviceId: string | null; ipAddress: string | null }> {
    const response = await this.client.get(`/reward-service/v1/customers/${customerId}/device`);
    if (response.status >= 400) {
      return { deviceId: null, ipAddress: null };
    }
    return response.data;
  }

  // Reverse of getCustomerByCode — resolves customerId -> the real
  // Customer.code, restoring getPaymentStatus's original
  // bookingTransaction.customer.code lookup (was a CustomerCardTierCache.novioCode
  // best-effort fallback, not guaranteed present for every customer).
  public async getCustomerCode(customerId: number): Promise<string | null> {
    const response = await this.client.get(`/reward-service/v1/customers/${customerId}/code`);
    if (response.status >= 400) {
      return null;
    }
    return response.data?.code ?? null;
  }

  // Resolves a customer code (from the OnArrival JWT's `sub` claim) back to
  // the numeric customerId reward-service keys on.
  public async getCustomerByCode(code: string): Promise<{ customerId: number; code: string } | null> {
    const response = await this.client.get(`/reward-service/v1/customers/by-code/${encodeURIComponent(code)}`);
    if (response.status >= 400) {
      return null;
    }
    return response.data;
  }

  // Analytics identity (MixPanel/CleverTap) — restores handleOnArrivalWebhook's
  // original local Customer+Mobile lookup, now a live bridge call.
  public async getCustomerProfile(customerId: number): Promise<{
    code: string;
    fullName: string;
    firstName: string;
    lastName: string;
    mobile: string | null;
  } | null> {
    const response = await this.client.get(`/reward-service/v1/customers/${customerId}/profile`);
    if (response.status >= 400) {
      return null;
    }
    return response.data;
  }

  // OnArrival eligibility gate — distinct from getCardTierSummary above,
  // which drives voucher PRICING and has known data-quality gaps (raw
  // YesBank flag, IOB omitted from its aggregate) that predate this
  // migration and are deliberately left alone. This hits a separate,
  // correct endpoint (NovioCardsService.hasAnyNovioCardIssued) built
  // specifically for OnArrival's hard eligibility gate.
  public async hasCardIssued(customerId: number): Promise<boolean> {
    const response = await this.client.get(`/reward-service/v1/customers/${customerId}/card-issued-status`);
    if (response.status >= 400) {
      return false;
    }
    return !!response.data?.hasCardIssued;
  }

  // Wallet-details composition migration: the tier-upgrade banner reaches
  // into RewardBrandOffersService/NonCardedCustomerCtaService (card-application
  // CTA routing, SIM-binding-gated offers) — genuinely novio-api-only business
  // logic, so this fetches the fully-built banner rather than porting that
  // logic here.
  public async getTierUpgradeBanner(params: {
    customerId: number;
    pricingTier: string;
    appVersion?: string;
    simBindingSignature?: string;
  }): Promise<TierUpgradeBannerType | null> {
    const response = await this.client.get(`/reward-service/v1/customers/${params.customerId}/tier-upgrade-banner`, {
      params: {
        pricingTier: params.pricingTier,
        appVersion: params.appVersion,
        simBindingSignature: params.simBindingSignature,
      },
    });
    if (response.status >= 400 || !response.data || Object.keys(response.data).length === 0) {
      return null;
    }
    return response.data;
  }

  // Discovery (guest) variant of the tier-upgrade banner — no customer id,
  // always resolved at the NON_CARDED pricing tier.
  public async getDiscoveryTierUpgradeBanner(appVersion?: string): Promise<TierUpgradeBannerType | null> {
    const response = await this.client.get('/reward-service/v1/discovery/tier-upgrade-banner', {
      params: { pricingTier: 'nonCarded', appVersion },
    });
    if (response.status >= 400 || !response.data || Object.keys(response.data).length === 0) {
      return null;
    }
    return response.data;
  }

  // Rewards-catalog-listing composition migration: OfferBanner is shared,
  // cross-product CMS content (Fixed Deposit/Personal Loan screens use the
  // same table/service too), so it stays in novio-api — this fetches just
  // the REWARDS_LISTING slice rather than that system being migrated.
  public async getRewardsListingBanners(appVersion?: string): Promise<Record<string, unknown>[]> {
    const response = await this.client.get('/reward-service/v1/rewards-listing-banners', {
      params: { appVersion },
    });
    if (response.status >= 400) {
      return [];
    }
    return response.data;
  }
}

export default new NovioApiClient();
