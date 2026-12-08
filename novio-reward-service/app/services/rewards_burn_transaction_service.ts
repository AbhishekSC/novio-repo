import { type TransactionClientContract } from '@adonisjs/lucid/types/database';
import { DateTime } from 'luxon';
import db from '@adonisjs/lucid/services/db';
import logger from '@adonisjs/core/services/logger';
import RewardsTransaction, { type RewardsTransactionMetaType } from '#models/rewards_transaction';
import RewardsSummary from '#models/rewards_summary';
import RewardsTransactionBreakup from '#models/rewards_transaction_breakup';
import CustomerCardTierCache from '#models/customer_card_tier_cache';
import UsageSyncBackProducer from '#producers/usage_sync_back_producer';
import {
  RewardsSourceEnum,
  RewardsSummaryStatusEnum,
  RewardsSummaryTypeEnum,
  RewardsTransactionPurposeEnum,
  RewardsTransactionStatusEnum,
  RewardsTransactionTypeEnum,
} from '#contracts/enums/rewards';
import { TRAVEL_PROMO_COINS_SOURCE } from '#contracts/constants/on_arrival';

export class InsufficientCoinsError extends Error {
  constructor() {
    super('Insufficient coins.');
  }
}

export class RefundNotAllowedError extends Error {
  constructor() {
    super('Refund is not allowed for completed reward transactions');
  }
}

export class InsufficientHoldBalanceError extends Error {
  constructor(message: string) {
    super(message);
  }
}

type CoinDetailType = {
  summaryId: number;
  requiredCoins: number;
  availableCoins: number;
  type: RewardsSummaryTypeEnum;
  source: string | null;
};

type CoinRedemptionDetailsType = {
  coinDetails: CoinDetailType[];
  promotionalCoins: number;
  coins: number;
};

// Faithful port of customer-api's real hold->spent voucher-purchase state
// machine (RewardsTransactionService.getCoinRedemptionDetails /
// initiateRewardPurchaseTransaction / completeRewardPurchaseTransaction /
// cancelRewardTransaction / refundRewardPurchaseTransaction). This replaces
// the earlier single-step SpendCoinsService.burn(), which didn't have a hold
// phase at all — a real gap found while reading the actual BURN flow in
// detail, not a stylistic rewrite.
class RewardsBurnTransactionService {
  /**
   * Faithful port of getCoinRedemptionDetails() — multi-bucket priority
   * draw-down: Promo buckets first, then soonest-expiring within each tier.
   * Throws before any write if the customer's balance can't cover it.
   */
  public async getCoinRedemptionDetails(
    customerId: number,
    requiredCoinsValue: number,
    client?: TransactionClientContract,
    options?: { excludeSources?: string[] },
  ): Promise<CoinRedemptionDetailsType> {
    const buckets = await RewardsSummary.query({ client })
      .where('customerId', customerId)
      .andWhere('status', RewardsSummaryStatusEnum.ACTIVE)
      .andWhere((query) => {
        query
          .andWhere((subQuery) => {
            const now = DateTime.now().toUTC().toISO()!;
            subQuery.where('startDate', '<=', now).andWhere('endDate', '>=', now);
          })
          .orWhereNull('endDate');
      })
      .if(!!options?.excludeSources?.length, (query) => query.whereNotIn('source', options!.excludeSources!))
      .orderByRaw(`CASE WHEN source = ? THEN 0 WHEN type = 'PROMOTIONAL' THEN 1 ELSE 2 END`, [
        TRAVEL_PROMO_COINS_SOURCE,
      ])
      .orderByRaw('end_date IS NULL, end_date ASC')
      .if(!!client, (query) => query.forUpdate());

    let remaining = requiredCoinsValue;
    let promotionalCoins = 0;
    let coins = 0;
    const coinDetails: CoinDetailType[] = [];

    for (const bucket of buckets) {
      if (remaining <= 0) {
        break;
      }
      const available = bucket.balance ?? 0;
      if (available <= 0) {
        continue;
      }
      const requiredFromBucket = Math.min(remaining, available);

      coinDetails.push({
        summaryId: bucket.id,
        requiredCoins: requiredFromBucket,
        availableCoins: available,
        type: bucket.type,
        source: bucket.source,
      });

      if (bucket.type === RewardsSummaryTypeEnum.PROMOTIONAL) {
        promotionalCoins += requiredFromBucket;
      } else {
        coins += requiredFromBucket;
      }
      remaining -= requiredFromBucket;
    }

    if (remaining > 0) {
      throw new InsufficientCoinsError();
    }

    return { coinDetails, promotionalCoins, coins };
  }

  /**
   * Faithful port of initiateRewardPurchaseTransaction() — checks redemption
   * eligibility, creates the transaction as IN_PROGRESS, and puts the drawn
   * coins on HOLD (not spent yet) across every bucket involved.
   */
  public async initiateRewardPurchaseTransaction(params: {
    customerId: number;
    coins: number;
    voucherId?: string;
    orderId?: string;
    purpose?: RewardsTransactionPurposeEnum;
    meta?: RewardsTransactionMetaType;
  }): Promise<{ rewardsTransactionId: number }> {
    try {
      return await this.initiateRewardPurchaseTransactionInternal(params);
    } catch (error) {
      // Two concurrent requests for the same orderId can both pass the
      // check-before-create below and race to insert — the DB unique
      // constraint on order_id is what actually prevents a duplicate HOLD;
      // this just turns that race's loser into the same idempotent result
      // instead of an error.
      const pgError = error as { code?: string; constraint?: string };
      if (pgError.code === '23505' && params.orderId) {
        const existing = await RewardsTransaction.query()
          .where('orderId', params.orderId)
          .andWhere('isDeleted', false)
          .first();
        if (existing) {
          return { rewardsTransactionId: Number(existing.id) };
        }
      }
      throw error;
    }
  }

  private async initiateRewardPurchaseTransactionInternal(params: {
    customerId: number;
    coins: number;
    voucherId?: string;
    orderId?: string;
    purpose?: RewardsTransactionPurposeEnum;
    meta?: RewardsTransactionMetaType;
  }): Promise<{ rewardsTransactionId: number }> {
    return db.transaction(async (trx) => {
      // Idempotency: a duplicate purchase request (double-tap, retried HTTP
      // call) for the same orderId returns the existing HOLD instead of
      // creating a second one — this covers the common sequential case; the
      // catch in the caller above covers the concurrent race.
      if (params.orderId) {
        const existing = await RewardsTransaction.query({ client: trx })
          .where('orderId', params.orderId)
          .andWhere('isDeleted', false)
          .first();
        if (existing) {
          return { rewardsTransactionId: Number(existing.id) };
        }
      }

      const excludeSources =
        params.purpose === RewardsTransactionPurposeEnum.FLIGHT_BOOKING ? [] : [TRAVEL_PROMO_COINS_SOURCE];
      const redemptionData = await this.getCoinRedemptionDetails(params.customerId, params.coins, trx, {
        excludeSources,
      });

      const transaction = await RewardsTransaction.create(
        {
          customerId: params.customerId,
          voucherId: params.voucherId,
          orderId: params.orderId,
          type: RewardsTransactionTypeEnum.DEBIT,
          purpose: params.purpose ?? RewardsTransactionPurposeEnum.VOUCHER_PURCHASE,
          coins: params.coins,
          status: RewardsTransactionStatusEnum.IN_PROGRESS,
          isDeleted: false,
          meta: params.meta ?? null,
        },
        { client: trx },
      );

      for (const detail of redemptionData.coinDetails) {
        const summary = await RewardsSummary.query({ client: trx }).where('id', detail.summaryId).firstOrFail();
        summary.hold = (summary.hold ?? 0) + detail.requiredCoins;
        summary.useTransaction(trx);
        await summary.save();

        await RewardsTransactionBreakup.create(
          {
            rewardsTransactionId: transaction.id,
            rewardsSummaryId: summary.id,
            coins: detail.requiredCoins,
            isDeleted: false,
          },
          { client: trx },
        );
      }

      const totalBalanceResult = await RewardsSummary.query({ client: trx })
        .where('customerId', params.customerId)
        .andWhere('status', RewardsSummaryStatusEnum.ACTIVE)
        .sum('coins as total')
        .sum('hold as totalHold')
        .sum('spent as totalSpent')
        .first();
      const extras = (totalBalanceResult as unknown as { $extras: Record<string, string> })?.$extras ?? {};
      const totalBalance = Number(extras.total ?? 0) - Number(extras.totalHold ?? 0) - Number(extras.totalSpent ?? 0);
      transaction.balanceAfter = totalBalance;
      transaction.balanceBefore = totalBalance + params.coins;
      transaction.useTransaction(trx);
      await transaction.save();

      return { rewardsTransactionId: Number(transaction.id) };
    });
  }

  /**
   * OnArrival-only — payment succeeding and the booking actually being
   * confirmed by the airline are two separate real-world events (unlike a
   * voucher purchase, where they're the same moment). This covers the first
   * one: converts HOLD to SPENT and marks PAYMENT_SUCCESS (a schema status
   * already defined, just unused until now) — but deliberately does NOT fire
   * the bank burn-sync event. If the booking fails to confirm afterward and
   * gets refunded, no partner ever sees a "spent" event to walk back.
   * completeRewardPurchaseTransaction() (below) is the real trigger point
   * for that sync, called later once the booking is actually confirmed —
   * its hold-adjustment math already self-corrects into a safe no-op when
   * called on a transaction whose hold this method already converted.
   */
  public async convertHoldToSpentTransaction(rewardsTransactionId: number): Promise<void> {
    const transaction = await RewardsTransaction.findOrFail(rewardsTransactionId);
    if (
      [RewardsTransactionStatusEnum.PAYMENT_SUCCESS, RewardsTransactionStatusEnum.COMPLETED].includes(
        transaction.status,
      )
    ) {
      return;
    }

    await db.transaction(async (trx) => {
      const breakups = await RewardsTransactionBreakup.query({ client: trx })
        .where('rewardsTransactionId', rewardsTransactionId)
        .andWhere('isDeleted', false);

      for (const breakup of breakups) {
        const summary = await RewardsSummary.query({ client: trx })
          .where('id', breakup.rewardsSummaryId)
          .forUpdate()
          .firstOrFail();

        const currentHold = summary.hold ?? 0;
        if (currentHold < breakup.coins) {
          throw new InsufficientHoldBalanceError(
            `Insufficient hold balance in bucket ${breakup.rewardsSummaryId}. Required: ${breakup.coins}, Available: ${currentHold}`,
          );
        }

        summary.hold = currentHold - breakup.coins;
        summary.spent = (summary.spent ?? 0) + breakup.coins;
        summary.useTransaction(trx);
        await summary.save();
      }

      transaction.status = RewardsTransactionStatusEnum.PAYMENT_SUCCESS;
      transaction.useTransaction(trx);
      await transaction.save();
    });
  }

  /**
   * Faithful port of completeRewardPurchaseTransaction() — moves every
   * breakup's coins from HOLD to SPENT, marks COMPLETED, then fires the
   * bank burn-sync event per source (this is the real trigger point —
   * customer-api's EarnedRewardsService.updateCoinRedemption only ever
   * runs on completion, never on initiation).
   */
  public async completeRewardPurchaseTransaction(
    rewardsTransactionId: number,
    customerRewardId?: number,
  ): Promise<void> {
    const transaction = await RewardsTransaction.findOrFail(rewardsTransactionId);
    if (transaction.status === RewardsTransactionStatusEnum.COMPLETED) {
      return;
    }

    const alreadySpent = transaction.status === RewardsTransactionStatusEnum.PAYMENT_SUCCESS;
    const drawnAmounts: Array<{ source: RewardsSourceEnum; coins: number }> = [];

    await db.transaction(async (trx) => {
      const breakups = await RewardsTransactionBreakup.query({ client: trx })
        .where('rewardsTransactionId', rewardsTransactionId)
        .andWhere('isDeleted', false);

      for (const breakup of breakups) {
        const summary = await RewardsSummary.query({ client: trx })
          .where('id', breakup.rewardsSummaryId)
          .forUpdate()
          .firstOrFail();

        if (!alreadySpent) {
          let newHold = (summary.hold ?? 0) - breakup.coins;
          let newSpent = (summary.spent ?? 0) + breakup.coins;
          if (newHold < 0) {
            newHold = 0;
            newSpent = (summary.coins ?? 0) - (summary.balance ?? 0);
          }
          summary.hold = newHold;
          summary.spent = newSpent;
          summary.useTransaction(trx);
          await summary.save();
        }

        if (summary.source && summary.type !== RewardsSummaryTypeEnum.PROMOTIONAL) {
          drawnAmounts.push({ source: summary.source as RewardsSourceEnum, coins: breakup.coins });
        }
      }

      transaction.status = RewardsTransactionStatusEnum.COMPLETED;
      transaction.useTransaction(trx);
      await transaction.save();
    });

    await this.sendUsageSyncBackEvents(transaction, drawnAmounts, customerRewardId);
  }

  /**
   * Faithful port of cancelRewardTransaction() — releases every breakup's
   * held coins (never touches spent, since a cancelled purchase never
   * completed) and marks FAILED.
   */
  public async cancelRewardTransaction(rewardsTransactionId: number, isReprocess = false): Promise<void> {
    const transaction = await RewardsTransaction.findOrFail(rewardsTransactionId);
    if (transaction.status === RewardsTransactionStatusEnum.FAILED && !isReprocess) {
      return;
    }

    await db.transaction(async (trx) => {
      const breakups = await RewardsTransactionBreakup.query({ client: trx })
        .where('rewardsTransactionId', rewardsTransactionId)
        .andWhere('isDeleted', false);

      for (const breakup of breakups) {
        const summary = await RewardsSummary.query({ client: trx })
          .where('id', breakup.rewardsSummaryId)
          .forUpdate()
          .firstOrFail();
        summary.hold = Math.max(0, (summary.hold ?? 0) - breakup.coins);
        summary.useTransaction(trx);
        await summary.save();
      }

      transaction.status = RewardsTransactionStatusEnum.FAILED;
      transaction.isCoinsRefunded = true;
      transaction.useTransaction(trx);
      await transaction.save();
    });
  }

  /**
   * Faithful port of refundRewardPurchaseTransaction() — releases only the
   * still-HELD portion of each breakup (real system never reverses an
   * already-COMPLETED spend here; that path doesn't exist in customer-api
   * either, guarded upstream by "refund not allowed for completed
   * transactions").
   */
  public async refundRewardPurchaseTransaction(rewardsTransactionId: number): Promise<void> {
    await db.transaction(async (trx) => {
      const transaction = await RewardsTransaction.query({ client: trx })
        .where('id', rewardsTransactionId)
        .firstOrFail();
      const breakups = await RewardsTransactionBreakup.query({ client: trx })
        .where('rewardsTransactionId', rewardsTransactionId)
        .andWhere('isDeleted', false);

      for (const breakup of breakups) {
        const refundableCoinsInBreakup = breakup.coins - (breakup.refundedCoins ?? 0);
        if (refundableCoinsInBreakup <= 0) {
          continue;
        }

        const summary = await RewardsSummary.query({ client: trx })
          .where('id', breakup.rewardsSummaryId)
          .forUpdate()
          .firstOrFail();
        summary.hold = Math.max(0, (summary.hold ?? 0) - refundableCoinsInBreakup);
        summary.useTransaction(trx);
        await summary.save();

        breakup.refundedCoins = (breakup.refundedCoins ?? 0) + refundableCoinsInBreakup;
        breakup.useTransaction(trx);
        await breakup.save();
      }

      transaction.status = RewardsTransactionStatusEnum.REFUND_SUCCESS;
      transaction.isCoinsRefunded = true;
      transaction.useTransaction(trx);
      await transaction.save();
    });
  }

  /**
   * OnArrival-only — faithful port of customer-api's OnArrival
   * CoinsManagementService.refundSpentCoins(). Unlike refundRewardPurchaseTransaction
   * above (which reverses a still-HELD voucher purchase), this reverses coins
   * that already moved HOLD->SPENT via convertHoldToSpentTransaction/
   * completeRewardPurchaseTransaction — so it decrements `spent`, not `hold`,
   * and supports partial/cumulative refunds across multiple requests (a
   * booking can be partially refunded more than once), tracked via each
   * breakup's own refundedCoins and the transaction's own cumulative
   * refundedCoins field.
   */
  public async refundSpentCoins(
    rewardsTransactionId: number,
    coinsToRefund: number,
    options?: {
      totalRefundAmount?: number;
      totalAlreadyRefunded?: number;
      originalAmount?: number;
      refundReference?: string;
    },
  ): Promise<void> {
    const transaction = await RewardsTransaction.findOrFail(rewardsTransactionId);

    // Dedup against a retried call for the SAME refund request — a network
    // timeout on the first attempt's response must not cause a second
    // attempt to refund the same coins twice.
    if (options?.refundReference && transaction.meta?.appliedRefundReferences?.includes(options.refundReference)) {
      return;
    }

    if (coinsToRefund === 0) {
      if (
        options?.totalRefundAmount !== undefined &&
        options?.totalAlreadyRefunded !== undefined &&
        options?.originalAmount !== undefined
      ) {
        const totalRefunded = options.totalRefundAmount + options.totalAlreadyRefunded;
        if (totalRefunded >= options.originalAmount) {
          transaction.status = RewardsTransactionStatusEnum.FULLY_REFUNDED;
        } else if (options.totalRefundAmount > 0) {
          transaction.status = RewardsTransactionStatusEnum.PARTIALLY_REFUNDED;
        }
        await transaction.save();
      }
      return;
    }

    if (coinsToRefund > transaction.coins) {
      throw new InsufficientHoldBalanceError(
        `Cannot refund ${coinsToRefund} coins - transaction only has ${transaction.coins} coins`,
      );
    }

    // Faithful port of isCoinRefundable()'s local pre-check — a transaction
    // outside these statuses (e.g. FAILED, from a HOLD-coins release) has no
    // spent coins left to refund. This was a silent skip locally, not an
    // error, so it stays one here too (distinct from the genuine data
    // errors below, which do throw).
    const refundableStatuses = [
      RewardsTransactionStatusEnum.PAYMENT_SUCCESS,
      RewardsTransactionStatusEnum.COMPLETED,
      RewardsTransactionStatusEnum.REFUND_INITIATED,
      RewardsTransactionStatusEnum.PARTIALLY_REFUNDED,
    ];
    if (!refundableStatuses.includes(transaction.status)) {
      return;
    }

    await db.transaction(async (trx) => {
      const breakups = await RewardsTransactionBreakup.query({ client: trx })
        .where('rewardsTransactionId', rewardsTransactionId)
        .andWhere('isDeleted', false)
        .orderBy('id', 'asc');

      let remainingRefund = coinsToRefund;

      for (const breakup of breakups) {
        if (remainingRefund <= 0) {
          break;
        }

        const refundableCoinsInBreakup = breakup.coins - (breakup.refundedCoins ?? 0);
        if (refundableCoinsInBreakup <= 0) {
          continue;
        }

        const summary = await RewardsSummary.query({ client: trx })
          .where('id', breakup.rewardsSummaryId)
          .forUpdate()
          .firstOrFail();
        const coinsFromThisBucket = Math.min(refundableCoinsInBreakup, remainingRefund);

        summary.spent = Math.max(0, (summary.spent ?? 0) - coinsFromThisBucket);
        summary.useTransaction(trx);
        await summary.save();

        breakup.refundedCoins = (breakup.refundedCoins ?? 0) + coinsFromThisBucket;
        breakup.useTransaction(trx);
        await breakup.save();

        remainingRefund -= coinsFromThisBucket;
      }

      if (remainingRefund > 0) {
        throw new InsufficientHoldBalanceError(
          `Insufficient spent coins to refund. Requested: ${coinsToRefund}, Remaining: ${remainingRefund}`,
        );
      }

      let isFullyRefunded = false;
      if (
        options?.totalRefundAmount !== undefined &&
        options?.totalAlreadyRefunded !== undefined &&
        options?.originalAmount !== undefined
      ) {
        const totalRefunded = options.totalRefundAmount + options.totalAlreadyRefunded;
        isFullyRefunded = totalRefunded >= options.originalAmount;
      } else {
        isFullyRefunded = transaction.coins > 0 && coinsToRefund === transaction.coins;
      }

      if (isFullyRefunded) {
        transaction.status = RewardsTransactionStatusEnum.FULLY_REFUNDED;
      } else {
        transaction.status = RewardsTransactionStatusEnum.PARTIALLY_REFUNDED;
      }
      transaction.isCoinsRefunded = true;
      transaction.refundedCoins = (transaction.refundedCoins ?? 0) + coinsToRefund;
      if (options?.refundReference) {
        transaction.meta = {
          ...transaction.meta,
          appliedRefundReferences: [...(transaction.meta?.appliedRefundReferences ?? []), options.refundReference],
        };
      }
      transaction.useTransaction(trx);
      await transaction.save();
    });
  }

  /**
   * Faithful port of updateRewardRefundStatusToSuccess() — only acts if the
   * transaction is genuinely mid-refund; a no-op otherwise.
   */
  public async updateRewardRefundStatusToSuccess(
    rewardsTransactionId: number,
  ): Promise<{ refundSuccessDate: string } | Record<string, never>> {
    const transaction = await RewardsTransaction.findOrFail(rewardsTransactionId);
    if (transaction.status !== RewardsTransactionStatusEnum.REFUND_INITIATED) {
      return {};
    }
    await this.refundRewardPurchaseTransaction(rewardsTransactionId);
    return { refundSuccessDate: DateTime.now().toISO() as string };
  }

  // OnArrival-only — faithful port of BookingRefundService's
  // alignRewardsTransactionToFullyRefunded(): a belt-and-suspenders
  // correction called after the refund flow completes, forcing the status
  // to FULLY_REFUNDED unless it's already there or COMPLETED. A no-op
  // (not an error) if the transaction is missing or already in either state.
  public async forceFullyRefundedStatus(rewardsTransactionId: number): Promise<void> {
    const transaction = await RewardsTransaction.find(rewardsTransactionId);
    if (
      transaction &&
      ![RewardsTransactionStatusEnum.FULLY_REFUNDED, RewardsTransactionStatusEnum.COMPLETED].includes(
        transaction.status,
      )
    ) {
      transaction.status = RewardsTransactionStatusEnum.FULLY_REFUNDED;
      await transaction.save();
    }
  }

  // OnArrival-only — customer-api's BookingRefundService needs to know a
  // transaction's current status BEFORE deciding how much cash to refund
  // (whether coins were already released via a prior HOLD release changes
  // the cash-refund math itself, not just whether to also call
  // refundSpentCoins) — this can't be answered after the fact the way
  // refundSpentCoins' own silent-skip can.
  public async getTransactionStatus(rewardsTransactionId: number): Promise<RewardsTransactionStatusEnum> {
    const transaction = await RewardsTransaction.findOrFail(rewardsTransactionId);
    return transaction.status;
  }

  // OnArrival-only — faithful port of OnArrivalService's
  // checkTravelPromoCoinsEligibility() one-time-credit guard: has this
  // customer ever received a Travel Promo Coins credit before? Checked via
  // bucket EXISTENCE (RewardsSummary), not transaction history
  // (RewardsTransaction) — reward-summary:backfill-travel-coins only ever
  // migrated balance buckets, never the underlying transaction log, so a
  // transaction-history check would wrongly say "never credited" for any
  // customer whose real credit predates that backfill. A bucket is never
  // deleted once created (it just sits at balance 0 once fully spent), so
  // its existence is a reliable, permanent signal either way.
  public async hasRewardsSummaryBucket(customerId: number, source: string): Promise<boolean> {
    const summary = await RewardsSummary.query().where('customerId', customerId).andWhere('source', source).first();
    return !!summary;
  }

  // Faithful port of the "Refund is not allowed for completed reward
  // transactions" guard from customer-api's initiateRewardsTransactionRefund
  // — that guard read a local RewardsTransaction row directly; here it has
  // to run server-side instead, since customer-api no longer has one.
  public async markRefundInitiated(rewardsTransactionId: number): Promise<void> {
    const transaction = await RewardsTransaction.findOrFail(rewardsTransactionId);
    if (transaction.status === RewardsTransactionStatusEnum.COMPLETED) {
      throw new RefundNotAllowedError();
    }
    transaction.status = RewardsTransactionStatusEnum.REFUND_INITIATED;
    await transaction.save();
  }

  // OnArrival-only — a DIFFERENT business rule from markRefundInitiated()
  // above: this one is called when a cash refund is pending on an OnArrival
  // booking, and it explicitly ALLOWS the PAYMENT_SUCCESS/COMPLETED ->
  // REFUND_INITIATED transition (no throw on COMPLETED) — unlike the
  // voucher-refund-initiation guard, which blocks it. These are genuinely
  // different flows; do not merge them.
  public async markOnArrivalRefundInitiated(rewardsTransactionId: number): Promise<void> {
    const transaction = await RewardsTransaction.findOrFail(rewardsTransactionId);
    if (
      [RewardsTransactionStatusEnum.PAYMENT_SUCCESS, RewardsTransactionStatusEnum.COMPLETED].includes(
        transaction.status,
      )
    ) {
      transaction.status = RewardsTransactionStatusEnum.REFUND_INITIATED;
      await transaction.save();
    }
  }

  /**
   * Called when an external payment gateway (Airpay/PayU) confirms a refund
   * has been initiated on a completed purchase. Unconditionally transitions the
   * transaction to REFUND_INITIATED, matching the pre-migration monolith behavior.
   */
  public async markCompletedTransactionRefundInitiated(rewardsTransactionId: number): Promise<void> {
    const transaction = await RewardsTransaction.findOrFail(rewardsTransactionId);
    transaction.status = RewardsTransactionStatusEnum.REFUND_INITIATED;
    await transaction.save();
  }

  /**
   * Faithful port of customer-api's OnArrival CoinsManagementService.clawbackCreditedCoins()
   * — only uses rewardsTransactionId to resolve customerId; deducts from the
   * customer's active balance buckets in FIFO order (oldest first, by id),
   * across ANY bucket, not just the ones tied to this transaction. Creates no
   * new transaction record, never touches the original transaction's status,
   * and tolerates an insufficient balance (logs a warning, does not throw).
   */
  public async clawbackCoins(rewardsTransactionId: number, coinsToClawback: number, reason: string): Promise<void> {
    if (coinsToClawback <= 0) {
      return;
    }

    const transaction = await RewardsTransaction.findOrFail(rewardsTransactionId);

    await db.transaction(async (trx) => {
      const activeSummaries = await RewardsSummary.query({ client: trx })
        .where('customerId', transaction.customerId)
        .andWhere('balance', '>', 0)
        .orderBy('id', 'asc')
        .forUpdate();

      let remainingClawback = coinsToClawback;

      for (const summary of activeSummaries) {
        if (remainingClawback <= 0) {
          break;
        }

        const deductFromBucket = Math.min(summary.balance, remainingClawback);
        summary.balance = summary.balance - deductFromBucket;
        summary.spent = (summary.spent ?? 0) + deductFromBucket;
        summary.useTransaction(trx);
        await summary.save();

        remainingClawback -= deductFromBucket;
      }

      if (remainingClawback > 0) {
        logger.warn(
          {
            rewardsTransactionId,
            requestedClawback: coinsToClawback,
            actualClawback: coinsToClawback - remainingClawback,
            shortfall: remainingClawback,
            reason,
          },
          'Coins clawback: insufficient balance, partial clawback applied',
        );
      }
    });
  }

  private async sendUsageSyncBackEvents(
    transaction: RewardsTransaction,
    drawnAmounts: Array<{ source: RewardsSourceEnum; coins: number }>,
    customerRewardId?: number,
  ): Promise<void> {
    let dcbEntityId: string | undefined;
    if (drawnAmounts.some((drawn) => drawn.source === RewardsSourceEnum.DCB)) {
      const cardTier = await CustomerCardTierCache.query().where('customerId', transaction.customerId).first();
      dcbEntityId = cardTier?.cardSummary?.dcb?.entityId;
    }

    for (const drawn of drawnAmounts) {
      await UsageSyncBackProducer.send({
        customerId: transaction.customerId,
        source: drawn.source,
        coinsSpent: drawn.coins,
        rewardTransactionId: transaction.id,
        voucherId: transaction.voucherId ?? undefined,
        entityId: drawn.source === RewardsSourceEnum.DCB ? dcbEntityId : undefined,
        customerRewardId,
      });
    }
  }
}

export default new RewardsBurnTransactionService();
