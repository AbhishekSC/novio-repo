import { type HttpContext } from '@adonisjs/core/http';
import vine from '@vinejs/vine';
import CustomerReward from '#models/customer_reward';
import RewardsTransaction from '#models/rewards_transaction';
import RewardsSummary from '#models/rewards_summary';
import PaymentTransactionCache from '#models/payment_transaction_cache';
import { RewardsStatusEnum } from '#contracts/enums/vouchers';
import { RewardsTransactionStatusEnum } from '#contracts/enums/rewards';

// Bridge for customer-api's 3 admin analytics reports (app/Reports/Rewards/*)
// — CustomerReward/RewardsTransaction/RewardsSummary all live here now, so
// their old SQL-level joins against these tables (via local Lucid models)
// always returned empty/incomplete results. These resolve everything that
// lives in THIS service (joined here, in application code, against
// PaymentTransactionCache — the synced local copy of customer-api's
// PaymentTransaction); customer-api still enriches the result with
// mobile/code (Mobile/Customer are genuinely local, never migrated).
export default class RewardsAdminReportsController {
  public async failedRewardsAssignment({ request, response }: HttpContext): Promise<void> {
    const { from, to } = await vine
      .compile(vine.object({ from: vine.string(), to: vine.string() }))
      .validate(request.qs());

    const customerRewards = await CustomerReward.query()
      .whereIn('status', [RewardsStatusEnum.REFUND_INITIATED, RewardsStatusEnum.FAILED])
      .whereBetween('updatedAt', [from, to])
      .orderBy('updatedAt', 'desc');

    // PaymentTransactionCache.id is its own independent autoincrement, NOT
    // the original PaymentTransaction.id — the sync handler matches by its
    // own transactionId column (see payment_transaction_cache_handler.ts's
    // updateOrCreate({ transactionId: ... })). Joining on .id instead would
    // only coincidentally work for old backfilled rows where the two happen
    // to match, and silently break for every newly-synced cache row.
    const transactionIds = [...new Set(customerRewards.map((row) => row.transactionId))];
    const paymentTransactions = await PaymentTransactionCache.query().whereIn('transactionId', transactionIds);
    const paymentTransactionById = new Map(paymentTransactions.map((pt) => [pt.transactionId, pt]));

    // Left-join semantics preserved from the original — a CustomerReward row
    // with no matching cached payment transaction still shows up (with those
    // fields blank), it isn't silently dropped.
    const rows = customerRewards
      .map((customerReward) => {
        const paymentTransaction = paymentTransactionById.get(customerReward.transactionId);
        return {
          transactionId: customerReward.transactionId,
          orderId: paymentTransaction?.orderId ?? null,
          customerId: customerReward.customerId,
          paymentGateway: paymentTransaction?.paymentGateway ?? null,
          transactionStatus: paymentTransaction?.transactionStatus ?? null,
          rewardAssignmentStatus: customerReward.status,
          meta: paymentTransaction?.meta ?? null,
          transactionInitiateDate: paymentTransaction?.createdAt.toISO() ?? null,
        };
      })
      .sort((a, b) => ((a.transactionInitiateDate ?? '') < (b.transactionInitiateDate ?? '') ? 1 : -1));

    response.status(200).send(rows);
  }

  public async pendingRewardsStatusUpdate({ request, response }: HttpContext): Promise<void> {
    const { before } = await vine.compile(vine.object({ before: vine.string() })).validate(request.qs());

    const rewardsTransactions = await RewardsTransaction.query()
      .whereIn('status', [RewardsTransactionStatusEnum.IN_PROGRESS, RewardsTransactionStatusEnum.REFUND_INITIATED])
      .andWhere('updatedAt', '<', before)
      .orderBy('createdAt', 'desc');

    // RewardsTransaction has no numeric transactionId column post-migration
    // (customer-api's local one did) — orderId is the real cross-service
    // join key here, matching PaymentTransactionCache.orderId.
    const orderIds = [...new Set(rewardsTransactions.map((row) => row.orderId).filter((id): id is string => !!id))];
    const paymentTransactions = await PaymentTransactionCache.query().whereIn('orderId', orderIds);
    const paymentTransactionByOrderId = new Map(paymentTransactions.map((pt) => [pt.orderId, pt]));

    // PaymentTransactionCache.transactionId (not .id, its own independent
    // autoincrement — see the comment in failedRewardsAssignment above) is
    // the real id CustomerReward.transactionId refers to.
    const transactionIds = paymentTransactions.map((pt) => pt.transactionId);
    const customerRewards = await CustomerReward.query().whereIn('transactionId', transactionIds);
    const customerRewardByKey = new Map(customerRewards.map((cr) => [`${cr.customerId}:${cr.transactionId}`, cr]));

    // Left-join semantics preserved from the original — a RewardsTransaction
    // row with no matching cached payment transaction still shows up (with
    // those fields blank), it isn't silently dropped.
    const rows = rewardsTransactions.map((rewardsTransaction) => {
      const paymentTransaction = rewardsTransaction.orderId
        ? paymentTransactionByOrderId.get(rewardsTransaction.orderId)
        : undefined;
      const customerReward = paymentTransaction
        ? customerRewardByKey.get(`${rewardsTransaction.customerId}:${paymentTransaction.transactionId}`)
        : undefined;
      return {
        transactionId: paymentTransaction?.transactionId ?? null,
        orderId: paymentTransaction?.orderId ?? null,
        customerId: rewardsTransaction.customerId,
        transactionStatus: paymentTransaction?.transactionStatus ?? null,
        paymentGateway: paymentTransaction?.paymentGateway ?? null,
        rewardAssignmentStatus: customerReward?.status ?? null,
        meta: paymentTransaction?.meta ?? null,
        transactionInitiateDate: paymentTransaction?.createdAt.toISO() ?? null,
      };
    });

    response.status(200).send(rows);
  }

  public async customersWithCoinsOnHold({ request, response }: HttpContext): Promise<void> {
    const { before } = await vine.compile(vine.object({ before: vine.string() })).validate(request.qs());

    const rewardsSummaries = await RewardsSummary.query()
      .whereNotNull('hold')
      .andWhere('updatedAt', '<', before)
      .orderBy('createdAt', 'desc');

    const rows = rewardsSummaries.map((summary) => ({
      customerId: summary.customerId,
      totalCoins: summary.coins,
      holdCoins: summary.hold,
      spentCoins: summary.spent,
      balanceCoins: summary.balance,
      date: summary.updatedAt.toISO(),
    }));

    response.status(200).send(rows);
  }
}
