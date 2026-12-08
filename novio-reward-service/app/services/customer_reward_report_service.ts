import { DateTime } from 'luxon';
import PaymentTransactionCache from '#models/payment_transaction_cache';
import RewardsTransaction from '#models/rewards_transaction';
import CustomerReward from '#models/customer_reward';
import CustomerCardTierCache from '#models/customer_card_tier_cache';

export type CustomerRewardReportRowType = {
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

// Faithful port of customer-api's AdminReportDownloadQueue.fetchCustomerRewardReportData —
// the original ran ONE SQL join across PaymentTransaction/RewardsTransaction/
// CustomerReward, two of which are frozen local tables post-migration. Here
// the three reward-owned pieces (PaymentTransactionCache — synced via Kafka,
// RewardsTransaction, CustomerReward — both native) are fetched as a base
// query plus batch-lookups keyed by orderId/customerId and stitched together
// in JS, same pattern as admin_reward_service.ts's getRewardsList(). Customer
// identity (code/mobile) is NOT included — customer-api adds that locally
// from its own, still-live Customer/Mobile tables, same as it always did.
class CustomerRewardReportService {
  public async countCustomerRewardReportRows(params: {
    fromDate: string;
    toDate: string;
    customerId?: number;
    transactionId?: number;
    isRewardSuccessReport?: boolean;
  }): Promise<number> {
    const query = this.baseQuery(params);
    const result = await query.count('* as total').pojo<{ total: string | number }>().first();
    return Number(result?.total ?? 0);
  }

  public async fetchCustomerRewardReportRows(params: {
    fromDate: string;
    toDate: string;
    customerId?: number;
    transactionId?: number;
    isRewardSuccessReport?: boolean;
    offset: number;
    limit: number;
  }): Promise<CustomerRewardReportRowType[]> {
    const { offset, limit, ...rest } = params;
    const rows = await this.baseQuery(rest)
      .orderBy('customerId', 'asc')
      .orderBy('transactionDate', 'desc')
      .offset(offset)
      .limit(limit);

    if (!rows.length) {
      return [];
    }

    const orderIds = [...new Set(rows.map((r) => r.orderId))];
    const customerIds = [...new Set(rows.map((r) => r.customerId))];

    const [rewardsTransactions, cardTiers] = await Promise.all([
      RewardsTransaction.query().whereIn('orderId', orderIds),
      CustomerCardTierCache.query().whereIn('customerId', customerIds),
    ]);

    const rtByOrderId = new Map(rewardsTransactions.map((rt) => [rt.orderId as string, rt]));

    const rtIds = rewardsTransactions.map((rt) => rt.id);
    const customerRewards = rtIds.length ? await CustomerReward.query().whereIn('rewardTransactionId', rtIds) : [];
    const crByRtId = new Map(customerRewards.map((cr) => [cr.rewardTransactionId, cr]));
    const cardTierByCustomerId = new Map(cardTiers.map((ct) => [ct.customerId, ct]));

    return rows.map((row) => {
      const rt = row.orderId ? rtByOrderId.get(row.orderId) : undefined;
      const cr = rt ? crByRtId.get(rt.id) : undefined;
      const cardTier = cardTierByCustomerId.get(row.customerId);
      const summary = cardTier?.cardSummary;

      return {
        customerId: row.customerId,
        amountPaid: row.amount,
        voucherMaster: (row.meta?.voucher as Record<string, unknown>) ?? null,
        coinsRedeemed: rt?.coins ?? null,
        balanceBeforeTxn: rt?.balanceBefore ?? null,
        balanceAfterTxn: rt?.balanceAfter ?? null,
        paymentStatus: row.transactionStatus,
        rewardAssignmentStatus: cr?.status ?? null,
        orderId: row.orderId,
        paymentGateway: row.paymentGateway,
        customerRewardsOrderId: cr?.orderId ?? null,
        rewardCreatedAt: cr?.createdAt ? cr.createdAt.toISO() : null,
        sbmCardIssued: summary?.sbm?.cardIssued ? 'Y' : 'N',
        dcbCardIssued: summary?.dcb?.cardIssued ? 'Y' : 'N',
        yesCardIssued: summary?.yesBank?.isCardIssued ? 'Y' : 'N',
      };
    });
  }

  // eslint-disable-next-line @typescript-eslint/explicit-function-return-type
  private baseQuery(params: {
    fromDate: string;
    toDate: string;
    customerId?: number;
    transactionId?: number;
    isRewardSuccessReport?: boolean;
  }) {
    const query = PaymentTransactionCache.query()
      .where('productType', 'REWARD')
      .andWhereBetween('transactionDate', [
        DateTime.fromSQL(params.fromDate).toISO() ?? params.fromDate,
        DateTime.fromSQL(params.toDate).toISO() ?? params.toDate,
      ]);

    if (params.customerId) {
      query.andWhere('customerId', params.customerId);
    }
    if (params.transactionId) {
      query.andWhereRaw(`meta->'transactionCallbackResponse'->>'APTRANSACTIONID' = ?`, [String(params.transactionId)]);
    }
    if (params.isRewardSuccessReport) {
      // Faithful port of the original's `at.transaction_status = SUCCESS AND
      // cr.status = ASSIGNED` filter — expressed as a subquery against
      // CustomerReward's orderId rather than a join, since this base query
      // only reads PaymentTransactionCache.
      query
        .andWhere('transactionStatus', 'SUCCESS')
        .andWhereIn('orderId', CustomerReward.query().where('status', 'ASSIGNED').select('orderId'));
    }

    return query;
  }
}

export default new CustomerRewardReportService();
