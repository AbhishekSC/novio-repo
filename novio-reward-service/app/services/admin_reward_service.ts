import CustomerReward from '#models/customer_reward';
import PaymentTransactionCache from '#models/payment_transaction_cache';
import RewardsReadService from '#services/rewards_read_service';

// Faithful port of customer-api's AdminRewardsService.getRewardsList() —
// Using our local PaymentTransactionCache table, avoiding HTTP calls entirely!
export type AdminRewardsListRowType = {
  id: number;
  customerId: number;
  voucherId: string;
  voucherDetails: Record<string, unknown> | null;
  coins: number;
  amount: number;
  createdAt: string;
  transactionId: number;
  orderId: string | null;
  modeOfPayment: string | null;
  transactionStatus: string | null;
};

class AdminRewardService {
  public async getRewardsList(
    customerId: number,
    page: number,
    limit: number,
  ): Promise<{ meta: Record<string, unknown>; data: AdminRewardsListRowType[] }> {
    const paginated = await CustomerReward.query()
      .where('customerId', customerId)
      .orderBy('createdAt', 'desc')
      .paginate(page, limit);

    const rewards = paginated.all();
    const meta = paginated.getMeta();

    // Both CustomerReward.transactionId AND PaymentTransactionCache.transactionId
    // come back as strings here (Postgres bigint over the JSON boundary — same
    // quirk fixed elsewhere in this migration, e.g. voucher_assignment_service.ts's
    // rewardId cast). BOTH sides must be normalized to Number() before matching
    // (via a Map) — a string key never matches a number lookup, so skipping
    // either side's cast makes every row look orphaned and silently drops the
    // entire list (caught live: total was correct, data was always empty).
    // Step 4 Migration: Local cache read!
    const transactionIds = rewards.map((reward) => Number(reward.transactionId));

    // We fetch only what we need, matching the old HTTP response shape
    const transactions = await PaymentTransactionCache.query()
      .select('transactionId', 'orderId', 'modeOfPayment', 'transactionStatus')
      .whereIn('transactionId', transactionIds);
    const transactionsById = new Map(
      transactions.map((transaction) => [Number(transaction.transactionId), transaction]),
    );

    const data = rewards.map((reward) => {
      const transaction = transactionsById.get(Number(reward.transactionId));
      return {
        id: Number(reward.id),
        customerId: Number(reward.customerId),
        voucherId: reward.voucherId,
        voucherDetails: reward.voucherDetails,
        coins: reward.coins,
        amount: reward.amount,
        createdAt: reward.createdAt.toISO() as string,
        transactionId: Number(reward.transactionId),
        orderId: transaction?.orderId ?? null,
        modeOfPayment: transaction?.modeOfPayment ?? null,
        transactionStatus: transaction?.transactionStatus ?? null,
      };
    });

    return { meta, data };
  }

  // Faithful port of customer-api's AdminRewardsService.getRewardsCoins() —
  // already-built getRewardsCoinsSummary() does the real work (balance +
  // coinsUsed/coinsExpired), this just adds customerId onto the response,
  // same as novio-api's version did (the one piece that was genuinely its
  // own local data — a Customer-exists check — isn't repeated here, since
  // the caller/gateway is responsible for confirming the customerId is a
  // real admin-lookup target before reaching this service at all).
  public async getRewardsCoins(customerId: number): Promise<{
    customerId: number;
    totalCoins: number;
    coins: number;
    promoCoins: number;
    coinsUsed: number;
    coinsExpired: number;
  }> {
    const summary = await RewardsReadService.getRewardsCoinsSummary(customerId);
    return { customerId, ...summary };
  }
}

export default new AdminRewardService();
