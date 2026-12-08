import axios, { AxiosInstance } from 'axios';
import Env from '@ioc:Adonis/Core/Env';

// Read-only HTTP client to novio-reward-service's balance/earned-coins API.
// customer-api adds its own remaining OnArrival-only local data on top of
// these numbers — reward-service has no OnArrival awareness at all.
class RewardServiceReadClient {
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

  public async getCustomerRewardsBalance(customerId: number): Promise<{ promoCoins: number; coins: number }> {
    const response = await this.client.get(`/reward/v1/customers/${customerId}/balance`);
    if (response.status >= 400) {
      return { promoCoins: 0, coins: 0 };
    }
    return response.data;
  }

  public async getMonthEarnedCoins(
    customerId: number,
    month: 'current' | 'previous',
  ): Promise<{ promoEarned: number; rewardsEarned: number; totalEarned: number }> {
    const response = await this.client.get(`/reward/v1/customers/${customerId}/monthly-earned`, {
      params: { month },
    });
    if (response.status >= 400) {
      return { promoEarned: 0, rewardsEarned: 0, totalEarned: 0 };
    }
    return response.data;
  }

  public async getCurrentMonthCoinSpent(customerId: number): Promise<number> {
    const response = await this.client.get(`/reward/v1/customers/${customerId}/current-month-coin-spent`);
    if (response.status >= 400) {
      return 0;
    }
    return response.data.total;
  }

  // Full admin "Rewards Coins" screen response — reward-service now returns
  // totalCoins/coins/promoCoins/coinsUsed/coinsExpired together (it already
  // has both building blocks locally), so novio-api no longer assembles
  // anything itself — just adds the customerId (its own local data).
  public async getRewardsCoinsSummary(customerId: number): Promise<{
    totalCoins: number;
    coins: number;
    promoCoins: number;
    coinsUsed: number;
    coinsExpired: number;
  }> {
    const response = await this.client.get(`/reward/v1/customers/${customerId}/coins-used-and-expired`);
    if (response.status >= 400) {
      return { totalCoins: 0, coins: 0, promoCoins: 0, coinsUsed: 0, coinsExpired: 0 };
    }
    return response.data;
  }

  // Customer Rewards Report migration — reward-service owns the join across
  // PaymentTransactionCache/RewardsTransaction/CustomerReward now (all three
  // live there), since novio-api's local RewardsTransaction/CustomerReward
  // tables are frozen post-migration. Customer identity (code/mobile) is
  // intentionally NOT asked for here — novio-api still owns that locally.
  public async countCustomerRewardReportRows(params: {
    fromDate: string;
    toDate: string;
    customerId?: number;
    transactionId?: number;
    isRewardSuccessReport?: boolean;
  }): Promise<number> {
    const response = await this.client.get('/reward/v1/admin/customer-reward-report', {
      params: { ...params, countOnly: true },
    });
    if (response.status >= 400) {
      throw new Error(response.data?.message ?? 'Failed to count customer reward report rows');
    }
    return response.data.total;
  }

  public async fetchCustomerRewardReportRows(params: {
    fromDate: string;
    toDate: string;
    customerId?: number;
    transactionId?: number;
    isRewardSuccessReport?: boolean;
    offset: number;
    limit: number;
  }): Promise<RemoteCustomerRewardReportRowType[]> {
    const response = await this.client.get('/reward/v1/admin/customer-reward-report', { params });
    if (response.status >= 400) {
      throw new Error(response.data?.message ?? 'Failed to fetch customer reward report rows');
    }
    return response.data.data;
  }

  // Wallet-details composition (balance + voucher categories + card tier +
  // header banner + eligibility status) migrated to novio-reward-service —
  // see WalletDetailsService.getCustomerWalletDetails there. Analytics
  // firing and the customer.meta dedupe check stay here (see
  // CustomerWalletService.getCustomerWalletDetails), since they're the one
  // genuinely novio-api-only piece (SDK credentials + Customer profile).
  public async getWalletDetails(
    customerId: number,
    appVersion?: string,
    simBindingSignature?: string,
  ): Promise<RemoteWalletDetailsType> {
    // Mobile-facing shape mirrored exactly (no :customerId in the path) so a
    // future gateway can forward this with zero path-rewriting — customerId
    // goes via x-customer-id instead, same trust boundary as x-api-key today.
    const response = await this.client.get('/reward/v1/wallet/details', {
      headers: { 'x-customer-id': String(customerId) },
      params: { appVersion, simBindingSignature },
    });
    if (response.status >= 400) {
      throw new Error(response.data?.message ?? 'Failed to fetch wallet details from reward-service');
    }
    return response.data;
  }

  public async getDiscoveryWalletDetails(appVersion?: string): Promise<RemoteWalletDetailsType> {
    const response = await this.client.get('/reward/v1/discovery-wallet-details', { params: { appVersion } });
    if (response.status >= 400) {
      throw new Error(response.data?.message ?? 'Failed to fetch discovery wallet details from reward-service');
    }
    return response.data;
  }

  // Reward-service's own copy of transaction history (every migrated
  // source) — merged in getRewardsTransactionHistory() with novio-api's
  // remaining local (OnArrival-only) rows, since post-migration coin
  // activity no longer gets written locally at all.
  public async getTransactionHistory(
    customerId: number,
    page: number,
    limit: number,
    status?: string,
  ): Promise<{ meta: Record<string, unknown>; data: RemoteTransactionHistoryRowType[] }> {
    const response = await this.client.get('/reward/v1/transaction/history', {
      headers: { 'x-customer-id': String(customerId) },
      params: { page, limit, status },
    });
    if (response.status >= 400) {
      return { meta: { total: 0 }, data: [] };
    }
    return response.data;
  }

  // Replaces several local BookingTransaction.query() reads that silently
  // found nothing for any booking created after that table moved to
  // reward-service — see the memory note "migrated-table-models-are-off-limits-in-novio-api"
  // for the broader rule this closes a gap in. Returns null (not a throw) on
  // 404 so callers can keep their existing "booking not found locally" fallback
  // behavior rather than needing new error handling.
  public async getBookingTransactionByTransactionId(
    transactionId: number,
  ): Promise<RemoteBookingTransactionType | null> {
    const response = await this.client.get(`/reward/v1/booking-transactions/by-transaction-id/${transactionId}`);
    if (response.status >= 400) {
      return null;
    }
    return normalizeBookingTransaction(response.data);
  }

  // Same shape, looked up by reward-service's own id — for callers that
  // already hold the booking id directly (e.g. "My Bookings" detail screens).
  public async getBookingTransactionById(id: number): Promise<RemoteBookingTransactionType | null> {
    const response = await this.client.get(`/reward/v1/booking-transactions/${id}`);
    if (response.status >= 400) {
      return null;
    }
    return normalizeBookingTransaction(response.data);
  }

  // Bridge for the 3 admin analytics reports in app/Reports/Rewards/ —
  // CustomerReward/RewardsTransaction/RewardsSummary all now live in
  // reward-service, so their old SQL-level joins against those tables
  // (via local Lucid models) always returned empty/incomplete results.
  // mobile/code enrichment (genuinely local — Mobile/Customer never
  // migrated) is done by the caller after this.
  public async getFailedRewardsAssignmentReportRows(
    from: string,
    to: string,
  ): Promise<
    Array<{
      transactionId: number;
      orderId: string | null;
      customerId: number;
      paymentGateway: string | null;
      transactionStatus: string | null;
      rewardAssignmentStatus: string;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      meta: any;
      transactionInitiateDate: string | null;
    }>
  > {
    const response = await this.client.get('/reward/v1/admin/reports/failed-rewards-assignment', {
      params: { from, to },
    });
    if (response.status >= 400) {
      return [];
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return (response.data as any[]).map((row) => ({
      ...row,
      transactionId: Number(row.transactionId),
      customerId: Number(row.customerId),
    }));
  }

  public async getPendingRewardsStatusUpdateReportRows(before: string): Promise<
    Array<{
      transactionId: number | null;
      orderId: string | null;
      customerId: number;
      transactionStatus: string | null;
      paymentGateway: string | null;
      rewardAssignmentStatus: string | null;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      meta: any;
      transactionInitiateDate: string | null;
    }>
  > {
    const response = await this.client.get('/reward/v1/admin/reports/pending-rewards-status-update', {
      params: { before },
    });
    if (response.status >= 400) {
      return [];
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return (response.data as any[]).map((row) => ({
      ...row,
      transactionId: row.transactionId === null ? null : Number(row.transactionId),
      customerId: Number(row.customerId),
    }));
  }

  public async getCustomersWithCoinsOnHoldReportRows(before: string): Promise<
    Array<{
      customerId: number;
      totalCoins: number;
      holdCoins: number;
      spentCoins: number;
      balanceCoins: number;
      date: string;
    }>
  > {
    const response = await this.client.get('/reward/v1/admin/reports/customers-with-coins-on-hold', {
      params: { before },
    });
    if (response.status >= 400) {
      return [];
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return (response.data as any[]).map((row) => ({
      customerId: Number(row.customerId),
      totalCoins: Number(row.totalCoins),
      holdCoins: Number(row.holdCoins),
      spentCoins: Number(row.spentCoins),
      balanceCoins: Number(row.balanceCoins),
      date: row.date,
    }));
  }

  // Bridge for commands/SyncCoinBurn.ts's discovery query — same filters its
  // old local BookingTransaction query used.
  public async getBookingsPendingSbmSync(params: {
    customerId?: number;
    bookingTransactionId?: number;
    from?: string;
    to?: string;
  }): Promise<Array<{ id: number; customerId: number; rewardsTransactionId: number | null }>> {
    const response = await this.client.get('/reward/v1/booking-transactions/pending-sbm-sync', { params });
    if (response.status >= 400) {
      return [];
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return (response.data as any[]).map((row) => ({
      id: Number(row.id),
      customerId: Number(row.customerId),
      rewardsTransactionId: row.rewardsTransactionId === null ? null : Number(row.rewardsTransactionId),
    }));
  }

  // Bridge for EarnedRewardsService.updateCoinRedemption — RewardsTransaction/
  // RewardsTransactionBreakup/RewardsSummary/CustomerReward/BookingTransaction
  // all live here now. Returns null if the transaction isn't eligible (same
  // "not completed yet" check the original did locally). The actual SBM/DCB
  // burn execution (bank API calls, DCB SFTP row) stays customer-api-owned.
  public async getRewardsRedemptionContext(
    rewardsTransactionId: number,
    customerId: number,
  ): Promise<{
    id: number;
    purpose: string;
    bookingTransactionId: number | null;
    createdAt: string;
    isSbmCoinUsageSynced: boolean | null;
    customerRewardId: number | null;
    breakups: Array<{ coins: number; source: string | null }>;
  } | null> {
    const response = await this.client.get(`/reward/v1/rewards-transactions/${rewardsTransactionId}/redemption-context`, {
      params: { customerId },
    });
    if (response.status >= 400 || !response.data) {
      return null;
    }
    return {
      ...response.data,
      id: Number(response.data.id),
      bookingTransactionId: response.data.bookingTransactionId === null ? null : Number(response.data.bookingTransactionId),
      customerRewardId: response.data.customerRewardId === null ? null : Number(response.data.customerRewardId),
      breakups: (response.data.breakups as Array<{ coins: number; source: string | null }>).map((b) => ({
        coins: Number(b.coins),
        source: b.source,
      })),
    };
  }

  public async markSbmCoinUsageSynced(rewardsTransactionId: number, bookingTransactionId?: number): Promise<void> {
    const response = await this.client.post(
      `/reward/v1/rewards-transactions/${rewardsTransactionId}/mark-sbm-coin-usage-synced`,
      { bookingTransactionId },
    );
    if (response.status >= 400) {
      throw new Error(response.data?.message ?? 'Failed to mark SBM coin usage synced');
    }
  }

  // Bridge for onarrival:reconcile-coin-transitions's discovery query — the
  // actual retry calls (RewardServiceBurnClient.convertHoldToSpent/complete/
  // cancel) are unchanged, only the "which bookings need retrying" read.
  public async getBookingsForReconciliation(
    status: string,
    sinceISO: string,
  ): Promise<Array<{ id: number; rewardsTransactionId: number }>> {
    const response = await this.client.get('/reward/v1/booking-transactions/reconciliation', {
      params: { status, sinceISO },
    });
    if (response.status >= 400) {
      return [];
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return (response.data as any[]).map((row) => ({
      id: Number(row.id),
      rewardsTransactionId: Number(row.rewardsTransactionId),
    }));
  }

  // Batch read for getRewardsTransactionHistory's hydration helpers — one
  // call per page of transaction-history rows instead of N+1 byId calls.
  // Only the 3 fields those helpers read; returns a Map keyed by booking id,
  // numeric fields coerced the same way normalizeBookingTransaction does.
  public async getBookingTransactionsBatch(ids: number[]): Promise<
    Map<
      number,
      {
        finalAmount: number;
        amountRefunded: number;
        meta: Record<string, any> | null;
        bookingReference: string | null;
        onArrivalOrderId: string | null;
        bookingStatus: string;
      }
    >
  > {
    if (ids.length === 0) {
      return new Map();
    }

    const response = await this.client.get('/reward/v1/booking-transactions/batch', {
      params: { ids: ids.join(',') },
    });
    if (response.status >= 400) {
      return new Map();
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return new Map(
      (response.data as any[]).map((row) => [
        Number(row.id),
        {
          finalAmount: Number(row.finalAmount),
          amountRefunded: Number(row.amountRefunded),
          meta: row.meta,
          bookingReference: row.bookingReference,
          onArrivalOrderId: row.onArrivalOrderId,
          bookingStatus: row.bookingStatus,
        },
      ]),
    );
  }

  // Replaces BookingTransaction.countCompletedBookings(customerId, excludeId) —
  // same local-read gap as above. excludeBookingTransactionId lets a caller
  // ask "how many OTHER completed bookings" (e.g. first-time-vs-returning
  // campaign classification for the booking currently being processed).
  public async getCompletedBookingCount(customerId: number, excludeBookingTransactionId?: number): Promise<number> {
    const response = await this.client.get(`/reward/v1/customers/${customerId}/completed-booking-count`, {
      params: { excludeBookingTransactionId },
    });
    if (response.status >= 400) {
      return 0;
    }
    return response.data.count;
  }

  // Replaces EarnAckConsumerHandler's local coinsEarnedStatus write — a
  // write, so routed as its own call rather than folded into a read.
  public async finalizeBookingCoinsEarned(bookingTransactionId: number, success: boolean): Promise<void> {
    const response = await this.client.post(
      `/reward/v1/booking-transactions/${bookingTransactionId}/finalize-coins-earned`,
      { success },
    );
    if (response.status >= 400) {
      throw new Error(response.data?.message ?? 'Failed to finalize booking coins-earned status');
    }
  }
}

export type RemoteBookingTransactionType = {
  id: number;
  customerId: number;
  rewardsTransactionId: number | null;
  onArrivalOrderId: string | null;
  onArrivalTransactionId: string;
  utr: string;
  rrn: string;
  bookingReference: string | null;
  bookingStatus: string;
  transactionStatus: string;
  baseAmount: number;
  convenienceFee: number;
  discountAmount: number;
  baseFare: number;
  taxAmount: number;
  coinsRedeemed: number;
  coinsRedeemedValue: number;
  finalAmount: number;
  effectiveAmount: number;
  dateOfTravel: string | undefined;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  flightDetails: Record<string, any> | null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  meta: Record<string, any> | null;
};

export type RemoteTransactionHistoryRowType = {
  id: number;
  legacyId: number | null;
  orderId: string | null;
  voucherId: string | null;
  amount: number | null;
  coins: number;
  type: string;
  purpose: string;
  source: string | null;
  displayMessage: string | null;
  status: string;
  meta: Record<string, unknown> | null;
  createdAt: string;
  startDate: string | null;
  endDate: string | null;
  canViewVoucherDetails: boolean;
  title: string | null;
  logo: string | null;
};

export type RemoteWalletDetailsType = {
  customerWallet: {
    customerId: number;
    coins: number;
    promotionalCoins: number;
    currentBalance: number;
    previousMonthEarnedCoins: number;
    currentMonthCoinSpent: number;
    isActive: boolean;
  };
  rewardCoinsInfo: Array<{ coins: string; description: string }>;
  headerBanner: string;
  filters: { name: string; value: string }[];
  haveNovioCard: boolean;
  tierUpgradeBanner: unknown;
  eligibilityStatus: string;
};

export type RemoteCustomerRewardReportRowType = {
  customerId: number;
  amountPaid: number;
  voucherMaster: Record<string, unknown> | null;
  coinsRedeemed: number | null;
  balanceBeforeTxn: number | null;
  balanceAfterTxn: number | null;
  paymentStatus: string;
  rewardAssignmentStatus: string | null;
  orderId: string;
  paymentGateway: string | null;
  customerRewardsOrderId: string | null;
  rewardCreatedAt: string | null;
  sbmCardIssued: 'Y' | 'N';
  dcbCardIssued: 'Y' | 'N';
  yesCardIssued: 'Y' | 'N';
};

// reward-service's Postgres driver returns BIGINT/NUMERIC columns as strings
// (node-pg's default, to avoid JS float precision loss) — id/customerId and
// every money/count field here come back quoted over HTTP even though
// they're semantically numbers. Coerce them back so callers doing strict
// equality (e.g. ownership checks) or arithmetic get a real number, matching
// what RemoteBookingTransactionType already declares.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function normalizeBookingTransaction(raw: any): RemoteBookingTransactionType {
  return {
    ...raw,
    id: Number(raw.id),
    customerId: Number(raw.customerId),
    rewardsTransactionId: raw.rewardsTransactionId === null ? null : Number(raw.rewardsTransactionId),
    baseAmount: Number(raw.baseAmount),
    convenienceFee: Number(raw.convenienceFee),
    discountAmount: Number(raw.discountAmount),
    baseFare: Number(raw.baseFare),
    taxAmount: Number(raw.taxAmount),
    coinsRedeemed: Number(raw.coinsRedeemed),
    coinsRedeemedValue: Number(raw.coinsRedeemedValue),
    finalAmount: Number(raw.finalAmount),
    effectiveAmount: Number(raw.effectiveAmount),
  };
}

export default new RewardServiceReadClient();
