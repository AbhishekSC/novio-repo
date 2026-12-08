import axios, { AxiosInstance } from 'axios';
import Env from '@ioc:Adonis/Core/Env';
import { VoucherPartnerEnum } from 'Contracts/enums/Vouchers';
import type { PurchasedVoucherDetailsType as PurchasedVoucherDetailsResponseType } from './VoucherMasterService';

// HTTP client for the Voucher-assignment pieces of novio-reward-service that
// customer-api still needs to reach into now that CustomerReward and the
// assignment worker have migrated there — the old local
// CustomerReward.findOneBy()/updateOneBy() calls this used to make.
export type RetryOrCreateAssignmentPayloadType = {
  customerId: number;
  voucherId: string;
  transactionId: number;
  voucherPartner: VoucherPartnerEnum;
  rewardTransactionId: number | null;
  customerName: string | null;
  mobileNumber: string | null;
};

export type PreparePurchaseResponseType = {
  canRedeem: true;
  voucher: {
    id: string;
    brandName: string;
    title: string;
    denomination: number;
    amount: number;
    savings: number;
    coins: number;
    partner: string;
    productCode: string;
    uatProductCode: string;
    monthlyDenominationRedemptionLimit: number;
    logo: string;
    voucherBanner: string;
    voucherCardBanner: string;
    pricingTier?: string;
  };
};

export class NotEligibleError extends Error {}
export class VoucherNotFoundError extends Error {}

export type VoucherCatalogRowType = {
  id: string;
  header: string;
  subHeader: string | null;
  brandName?: string;
  groupId: string;
  amount: number;
  denomination: number;
  coins: number;
  savings: number;
  category: string;
  logo: string;
  voucherBanner: string;
  voucherCardBanner: string | null;
  title: string;
  partner: string;
  order: number;
  offer?: number;
};

class RewardServiceVoucherClient {
  private _client?: AxiosInstance;

  private get client(): AxiosInstance {
    if (!this._client) {
      this._client = axios.create({
        baseURL: Env.get('REWARD_SERVICE_BASE_URL'),
        headers: { 'x-api-key': Env.get('REWARD_SERVICE_API_KEY') },
        validateStatus: () => true,
      });
    }
    return this._client;
  }

  
  public async getVoucherDetails(customerId: number, voucherId: string, appVersion?: string): Promise<any> {
    const response = await this.client.get('/reward/v1/voucher/details/' + voucherId, {
      headers: { 'x-customer-id': String(customerId) },
      params: { appVersion },
    });
    if (response.status >= 400) {
      throw new Error(response.data?.message ?? 'Failed to fetch voucher details');
    }
    return response.data;
  }

  public async getAssignmentStatus(
    customerId: number,
    transactionId: number,
  ): Promise<{ exists: boolean; status: string | null }> {
    const response = await this.client.get('/reward/v1/vouchers/assignment/status', {
      params: { customerId, transactionId },
    });
    if (response.status >= 400) {
      return { exists: false, status: null };
    }
    return response.data;
  }

  // "My Vouchers" view — reward-service now owns this operation end to end
  // (lookup, partner-specific redemption-details formatting, coin breakdown,
  // latest banner/logo, app-version formatting), since none of it depends on
  // anything only customer-api owns. This is a pure delegate: the response
  // is returned as-is, not reprocessed here.
  public async getPurchasedDetails(
    customerId: number,
    transactionId: number,
    appVersion?: string,
  ): Promise<PurchasedVoucherDetailsResponseType | null> {
    const response = await this.client.get(`/reward/v1/voucher/purchased/details/${transactionId}`, {
      headers: { 'x-customer-id': String(customerId) },
      params: { appVersion },
    });
    if (response.status === 404) {
      return null;
    }
    if (response.status >= 400) {
      throw new Error(response.data?.message ?? 'Failed to fetch purchased voucher details');
    }
    return response.data;
  }

  public async markRefundInitiated(customerId: number, transactionId: number): Promise<void> {
    await this.client.post('/reward/v1/vouchers/assignment/mark-refund-initiated', { customerId, transactionId });
  }

  public async retryOrCreateAssignment(payload: RetryOrCreateAssignmentPayloadType): Promise<void> {
    await this.client.post('/reward/v1/vouchers/assignment/retry-or-create', payload);
  }

  // Closes the gap RewardsService.generateRewardInvoice() has had since
  // CustomerReward migrated here — Payment stays excluded (orderId is
  // CustomerReward's own column, not a PaymentTransaction join; Payment
  // itself hasn't migrated).
  public async getRewardForInvoice(customerRewardId: number): Promise<{
    customerId: number;
    amount: number;
    createdAt: string;
    invoiceNumber: number | null;
    orderId: string | null;
    transactionId: number;
    voucherHeader: string | null;
    documentId: number | null;
  } | null> {
    const response = await this.client.get(`/reward/v1/customer-rewards/${customerRewardId}/for-invoice`);
    if (response.status === 404) {
      return null;
    }
    if (response.status >= 400) {
      throw new Error(response.data?.message ?? 'Failed to fetch reward-service customer reward for invoice');
    }
    return response.data;
  }

  // minimumNumber: customer-api's own local max invoiceNumber + 1 — keeps
  // numbering globally sequential across the legacy/reward-service
  // boundary. Row-locked server-side, so concurrent requests are safe.
  public async assignInvoiceNumber(customerRewardId: number, minimumNumber: number): Promise<number> {
    const response = await this.client.post(
      `/reward/v1/customer-rewards/${customerRewardId}/assign-invoice-number`,
      { minimumNumber },
    );
    if (response.status >= 400) {
      throw new Error(response.data?.message ?? 'Failed to assign reward-service invoice number');
    }
    return response.data.invoiceNumber;
  }

  public async getMaxInvoiceNumber(): Promise<number> {
    const response = await this.client.get('/reward/v1/customer-rewards/max-invoice-number');
    if (response.status >= 400) {
      throw new Error(response.data?.message ?? 'Failed to fetch reward-service max invoice number');
    }
    return response.data.max;
  }

  public async setInvoiceDocumentId(customerRewardId: number, documentId: number): Promise<void> {
    await this.client.post(`/reward/v1/customer-rewards/${customerRewardId}/set-invoice-document-id`, {
      documentId,
    });
  }

  // Voucher lookup + pricing-tier resolution + coins/eligibility decision —
  // now owned by reward-service. Payment stays here: this only decides
  // whether the purchase is allowed and what it costs, before
  // PaymentGateway.initiateTransaction() runs.
  public async preparePurchase(payload: {
    customerId: number;
    voucherId: string;
    appVersion?: string;
  }): Promise<PreparePurchaseResponseType> {
    const response = await this.client.post('/reward/v1/vouchers/purchase/prepare', payload);
    if (response.status === 404) {
      throw new VoucherNotFoundError(response.data?.message ?? 'Voucher not found');
    }
    if (response.status === 422) {
      throw new NotEligibleError(response.data?.message ?? 'You are not eligible to redeem this voucher.');
    }
    if (response.status >= 400) {
      throw new Error(response.data?.message ?? 'Failed to prepare voucher purchase');
    }
    return response.data;
  }

  // Full purchase orchestration (prepare + coin-hold + the payment-gateway
  // bridge call back into novio-api) now lives in reward-service — see
  // voucher_purchase_service.ts's initiate(). This replaces
  // purchaseRewardsVoucher()'s own local prepare+PaymentGateway+burn-initiate
  // sequence with a single call; the 404/422 mapping matches preparePurchase
  // above (reward-service's controller maps its own InsufficientCoinsError to
  // the same 422 NotEligibleError shape).
  public async initiatePurchase(payload: {
    customerId: number;
    voucherId: string;
    appVersion?: string;
  }): Promise<{
    voucherId: string;
    initiateTransaction: true;
    paymentGateway: string;
    initiateTransactionData: Record<string, unknown>;
    orderId: string;
    transactionId: number;
    chmod?: string;
    enforcePaymentList?: Record<string, unknown>[];
    action: { screen: string };
  }> {
    const response = await this.client.post('/reward/v1/vouchers/purchase/initiate', payload);
    if (response.status === 404) {
      throw new VoucherNotFoundError(response.data?.message ?? 'Voucher not found');
    }
    if (response.status === 422) {
      throw new NotEligibleError(response.data?.message ?? 'You are not eligible to redeem this voucher.');
    }
    if (response.status >= 400) {
      throw new Error(response.data?.message ?? 'Failed to initiate voucher purchase');
    }
    return response.data;
  }

  // Rewards-catalog-listing composition — reward-service owns the whole
  // thing now: catalog query (balance/pricing-tier resolution + V1/V2
  // dispatch), listing banners (via its own reverse call back here for the
  // shared OfferBanner CMS content), and coinSummary. customer-api only
  // re-attaches customer-timeline tracking (its own local analytics
  // record) on top.
  public async getRewardsListing(params: {
    customerId: number;
    page: number;
    limit: number;
    appVersion?: string;
    categories?: string[];
    sort?: { key: string; order: string }[];
  }): Promise<{
    meta: Record<string, unknown>;
    data: VoucherCatalogRowType[];
    banners: unknown[];
    coinSummary: {
      icon: string;
      totalCoins: number;
      earnedCoins: number;
      earnedCoinTitle: string;
      promotionalCoins: number;
      totalBalanceTitle: string;
      promotionalCoinTitle: string;
    };
  }> {
    const { sort, categories, customerId, ...rest } = params;
    const searchParams = new URLSearchParams();
    Object.entries(rest).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        searchParams.append(key, String(value));
      }
    });
    categories?.forEach((category) => searchParams.append('categories', category));
    if (sort?.length) {
      searchParams.append('sort', JSON.stringify(sort));
    }
    const response = await this.client.get(`/reward/v1/list?${searchParams.toString()}`, {
      headers: { 'x-customer-id': String(customerId) },
    });
    if (response.status >= 400) {
      throw new Error(response.data?.message ?? 'Failed to fetch rewards listing');
    }
    return response.data;
  }
}

export default new RewardServiceVoucherClient();
