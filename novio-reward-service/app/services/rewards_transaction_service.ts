import { DateTime } from 'luxon';
import db from '@adonisjs/lucid/services/db';
import { type TransactionClientContract } from '@adonisjs/lucid/types/database';
import RewardsTransaction from '#models/rewards_transaction';
import RewardsSummary from '#models/rewards_summary';
import RewardsTransactionBreakup from '#models/rewards_transaction_breakup';
import {
  RewardsSourceEnum,
  RewardsSummaryStatusEnum,
  RewardsSummaryTypeEnum,
  RewardsTransactionPurposeEnum,
  RewardsTransactionStatusEnum,
  RewardsTransactionTypeEnum,
} from '#contracts/enums/rewards';
import { OliveUserTransactionType } from '#contracts/enums/olive_upi';
import { type RewardsTransactionMetaType } from '#models/rewards_transaction';

export type CreateRewardsTransactionType = {
  customerId: number;
  source: RewardsSourceEnum;
  coins: number;
  type: RewardsTransactionTypeEnum;
  purpose: RewardsTransactionPurposeEnum;
  earnedDate?: Date;
  voucherId?: string;
  upiTransactionId?: string;
  dcbTransactionId?: string;
  dcbEntityId?: string;
  meta?: RewardsTransactionMetaType;
};

// Milestone bonus allocation and CleverTap/Mixpanel analytics events (real
// customer-api side effects of a credit) are deliberately not ported — out
// of scope for Coin Ledger core correctness, matching the "degraded/deferred"
// status already flagged for RewardMilestone in this migration.
class RewardsTransactionService {
  /**
   * Faithful port of customer-api's RewardsTransactionService.handleTransaction()
   * for the non-PROMO_EARNED branch (Promo isn't in this phase's scope) —
   * same resummed-total + per-source-bucket + breakup mechanics.
   */
  public async creditRewardsTransaction(
    payload: CreateRewardsTransactionType,
    trx?: TransactionClientContract,
  ): Promise<{ rewardsTransaction: RewardsTransaction; rewardsSummaryId: number }> {
    const isExternalTransaction = !!trx;
    const client = trx ?? (await db.transaction());

    try {
      const rewardsTransaction = await RewardsTransaction.create(
        {
          customerId: payload.customerId,
          source: payload.source,
          coins: payload.coins,
          type: payload.type,
          purpose: payload.purpose,
          status: RewardsTransactionStatusEnum.COMPLETED,
          voucherId: payload.voucherId,
          upiTransactionId: payload.upiTransactionId,
          dcbTransactionId: payload.dcbTransactionId,
          dcbEntityId: payload.dcbEntityId,
          meta: payload.meta,
          isDeleted: false,
          earnedDate: payload.earnedDate ? DateTime.fromJSDate(payload.earnedDate) : undefined,
          createdAt: payload.earnedDate ? DateTime.fromJSDate(payload.earnedDate) : undefined,
        },
        { client },
      );

      // Real logic: the summary's coin total is RESUMMED from the ledger,
      // never blindly incremented — this self-heals any drift.
      const sumResult = await RewardsTransaction.query({ client })
        .where('customerId', payload.customerId)
        .andWhere('source', payload.source)
        .andWhere('type', RewardsTransactionTypeEnum.CREDIT)
        .andWhere('status', RewardsTransactionStatusEnum.COMPLETED)
        .andWhere('isDeleted', false)
        .sum('coins as total')
        .first();
      const total = Number((sumResult as unknown as { $extras: { total: string } })?.$extras?.total ?? 0);

      let summary = await RewardsSummary.query({ client })
        .where('customerId', payload.customerId)
        .andWhere('source', payload.source)
        .forUpdate()
        .first();

      if (summary) {
        summary.coins = total;
        summary.useTransaction(client);
        await summary.save();
      } else {
        summary = new RewardsSummary();
        summary.customerId = payload.customerId;
        summary.source = payload.source;
        summary.type = RewardsSummaryTypeEnum.USAGE;
        summary.status = RewardsSummaryStatusEnum.ACTIVE;
        summary.coins = total;
        summary.hold = 0;
        summary.spent = 0;
        summary.useTransaction(client);
        await summary.save();
      }

      await RewardsTransactionBreakup.create(
        {
          rewardsTransactionId: rewardsTransaction.id,
          rewardsSummaryId: summary.id,
          coins: payload.coins,
          isDeleted: false,
        },
        { client },
      );

      const totalBalanceResult = await RewardsSummary.query({ client })
        .where('customerId', payload.customerId)
        .andWhere('status', RewardsSummaryStatusEnum.ACTIVE)
        .sum('coins as total')
        .first();
      const totalBalance = Number(
        (totalBalanceResult as unknown as { $extras: { total: string } })?.$extras?.total ?? 0,
      );
      rewardsTransaction.balanceAfter = totalBalance;
      rewardsTransaction.balanceBefore = totalBalance - payload.coins;
      rewardsTransaction.useTransaction(client);
      await rewardsTransaction.save();

      if (!isExternalTransaction) {
        await client.commit();
      }

      return { rewardsTransaction, rewardsSummaryId: summary.id };
    } catch (error) {
      if (!isExternalTransaction) {
        await client.rollback();
      }
      throw error;
    }
  }

  /**
   * Faithful port of customer-api's EarnedRewardsService.revertRewardsEarnedTransactions()
   * — finds any previous EARN transaction for the same customer/source/earnedDate,
   * reverses it (marks deleted, deletes its breakups, resums the summary), so a
   * corrected same-day file from the bank replaces rather than double-counts.
   */
  public async revertRewardsEarnedTransactions(
    params: {
      customerId: number;
      source: RewardsSourceEnum;
      earnedDate: Date;
      dcbTransactionId?: string;
      dcbEntityId?: string;
    },
    externalTrx?: TransactionClientContract,
  ): Promise<void> {
    const { customerId, source, earnedDate, dcbTransactionId, dcbEntityId } = params;
    const earnedDateTime = DateTime.fromJSDate(earnedDate).setZone('Asia/Kolkata');
    const dayStart = earnedDateTime.startOf('day').toUTC().toISO()!;
    const dayEnd = earnedDateTime.endOf('day').toUTC().toISO()!;

    const doWork = async (trx: TransactionClientContract): Promise<void> => {
      const query = RewardsTransaction.query({ client: trx })
        .where('customerId', customerId)
        .andWhere('type', RewardsTransactionTypeEnum.CREDIT)
        .andWhere('purpose', RewardsTransactionPurposeEnum.REWARDS_EARNED)
        .andWhere('source', source)
        .andWhere('isDeleted', false)
        .whereRaw('earned_date >= ? AND earned_date <= ?', [dayStart, dayEnd]);

      // DCB-specific: scope the revert to this exact transaction/entity, not
      // just customer+day, since a customer can have multiple DCB rows/day.
      if (source === RewardsSourceEnum.DCB && dcbTransactionId && dcbEntityId) {
        query.andWhere('dcbTransactionId', dcbTransactionId).andWhere('dcbEntityId', dcbEntityId);
      }

      const previousTransactions = await query;

      for (const transaction of previousTransactions) {
        const transactionSource = transaction.source;
        if (!transactionSource) {
          continue;
        }

        const summary = await RewardsSummary.query({ client: trx })
          .where('customerId', transaction.customerId)
          .andWhere('source', transactionSource)
          .first();

        if (!summary) {
          continue;
        }

        await RewardsTransaction.query({ client: trx }).where('id', transaction.id).update({ isDeleted: true });

        await RewardsTransactionBreakup.query({ client: trx })
          .where('rewardsTransactionId', transaction.id)
          .andWhere('rewardsSummaryId', summary.id)
          .update({ isDeleted: true });

        const sumResult = await RewardsTransaction.query({ client: trx })
          .where('customerId', transaction.customerId)
          .andWhere('source', transactionSource)
          .andWhere('type', RewardsTransactionTypeEnum.CREDIT)
          .andWhere('status', RewardsTransactionStatusEnum.COMPLETED)
          .andWhere('isDeleted', false)
          .sum('coins as total')
          .first();
        const total = Number((sumResult as unknown as { $extras: { total: string } })?.$extras?.total ?? 0);

        summary.coins = total;
        summary.useTransaction(trx);
        await summary.save();
      }
    };

    if (externalTrx) {
      await doWork(externalTrx);
    } else {
      await db.transaction(async (trx) => doWork(trx));
    }
  }

  /**
   * Faithful port of customer-api's RewardsTransactionService.creditNovioCoinsForOliveUpiTransaction()
   * (app/Services/RewardsTransactionService.ts:699) — same daily-cap re-clamp
   * (a second, DB-level cap check on top of novio-upi-service's own per-transaction
   * cap) and same upiTransactionId idempotency check, unchanged.
   */
  public async creditNovioCoinsForOliveUpiTransaction(params: {
    customerId: number;
    novioCoins: number;
    userType: OliveUserTransactionType;
    upiTransactionId: string;
    transactionPurpose: RewardsTransactionPurposeEnum;
    coinsLimit: number;
  }): Promise<void> {
    let { novioCoins } = params;
    const { customerId, userType, upiTransactionId, transactionPurpose, coinsLimit } = params;

    if (novioCoins <= 0) {
      return;
    }

    const date = DateTime.now().setZone('Asia/Kolkata');
    const startOfDay = date.startOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
    const endOfDay = date.endOf('day').toFormat('yyyy-MM-dd HH:mm:ss');

    if (userType !== OliveUserTransactionType.CO_BRAND_P2M) {
      const previousTotalCreditCoinsResult = await RewardsTransaction.query()
        .where('customerId', customerId)
        .andWhere('type', RewardsTransactionTypeEnum.CREDIT)
        .andWhere('isDeleted', false)
        .andWhere('status', RewardsTransactionStatusEnum.COMPLETED)
        .if(userType === OliveUserTransactionType.P2M, (query) => {
          query.andWhere('purpose', RewardsTransactionPurposeEnum.UPI_P2M_EARNED);
        })
        .if(userType === OliveUserTransactionType.P2P, (query) => {
          query.andWhere('purpose', RewardsTransactionPurposeEnum.UPI_P2P_EARNED);
        })
        .andWhereBetween('createdAt', [startOfDay, endOfDay])
        .sum('coins as totalCoins')
        .first();
      const previousTotalCreditCoins = Number(
        (previousTotalCreditCoinsResult as unknown as { $extras: { totalCoins: string } })?.$extras?.totalCoins ?? 0,
      );

      if (previousTotalCreditCoins) {
        const remainingCoins = coinsLimit - previousTotalCreditCoins;
        novioCoins = Math.min(novioCoins, remainingCoins);
      }
    }

    if (novioCoins <= 0) {
      return;
    }

    const existingTransaction = await RewardsTransaction.query()
      .where('customerId', customerId)
      .andWhere('upiTransactionId', upiTransactionId)
      .andWhere('type', RewardsTransactionTypeEnum.CREDIT)
      .andWhere('isDeleted', false)
      .first();

    if (existingTransaction) {
      return;
    }

    try {
      await this.creditRewardsTransaction({
        customerId,
        coins: novioCoins,
        type: RewardsTransactionTypeEnum.CREDIT,
        purpose: transactionPurpose,
        source: RewardsSourceEnum.UPI,
        upiTransactionId,
        meta: {
          upiTransactionId,
          upiTransactionAmount: novioCoins,
        },
      });
    } catch (error) {
      // Two concurrent duplicate deliveries can both pass the
      // existingTransaction check above and race to insert — the partial
      // unique index on (customerId, upiTransactionId) for CREDIT rows is
      // what actually prevents a double-credit; this just makes the race's
      // loser a no-op instead of an error, matching existingTransaction's
      // own "already credited, nothing to do" behavior.
      const pgError = error as { code?: string };
      if (pgError.code !== '23505') {
        throw error;
      }
    }
  }

  /**
   * Faithful port of the PROMO_EARNED branch of customer-api's
   * RewardsTransactionService.handleTransaction() — unlike creditRewardsTransaction
   * (resummed per-source bucket), every Promo credit creates a brand-new,
   * time-bound RewardsSummary row (type PROMOTIONAL, startDate/endDate),
   * never resummed or reused across calls. source is free text here (e.g.
   * "Refer and Earn", "Milestone Bonus"), matching the real system exactly.
   */
  public async creditPromoRewardsTransaction(params: {
    customerId: number;
    coins: number;
    source: string;
    startDate: Date;
    endDate: Date;
    earnedDate?: Date;
    displayMessage?: string;
    meta?: RewardsTransactionMetaType;
    sourceReference?: string;
  }): Promise<{ rewardsTransaction: RewardsTransaction; rewardsSummaryId: number }> {
    if (params.sourceReference) {
      const existing = await RewardsTransaction.query()
        .where('customerId', params.customerId)
        .andWhere('sourceReference', params.sourceReference)
        .andWhere('purpose', RewardsTransactionPurposeEnum.PROMO_EARNED)
        .andWhere('isDeleted', false)
        .first();
      if (existing) {
        const breakup = await RewardsTransactionBreakup.query().where('rewardsTransactionId', existing.id).first();
        return { rewardsTransaction: existing, rewardsSummaryId: breakup?.rewardsSummaryId ?? 0 };
      }
    }

    const client = await db.transaction();

    try {
      const rewardsTransaction = await RewardsTransaction.create(
        {
          customerId: params.customerId,
          source: params.source,
          coins: params.coins,
          type: RewardsTransactionTypeEnum.CREDIT,
          purpose: RewardsTransactionPurposeEnum.PROMO_EARNED,
          status: RewardsTransactionStatusEnum.COMPLETED,
          displayMessage: params.displayMessage,
          meta: params.meta,
          isDeleted: false,
          earnedDate: params.earnedDate ? DateTime.fromJSDate(params.earnedDate) : undefined,
          sourceReference: params.sourceReference,
        },
        { client },
      );

      const summary = new RewardsSummary();
      summary.customerId = params.customerId;
      summary.source = params.source;
      summary.type = RewardsSummaryTypeEnum.PROMOTIONAL;
      summary.status = RewardsSummaryStatusEnum.ACTIVE;
      summary.coins = params.coins;
      summary.hold = 0;
      summary.spent = 0;
      summary.startDate = DateTime.fromJSDate(params.startDate);
      summary.endDate = DateTime.fromJSDate(params.endDate);
      summary.useTransaction(client);
      await summary.save();

      await RewardsTransactionBreakup.create(
        {
          rewardsTransactionId: rewardsTransaction.id,
          rewardsSummaryId: summary.id,
          coins: params.coins,
          isDeleted: false,
        },
        { client },
      );

      const totalBalanceResult = await RewardsSummary.query({ client })
        .where('customerId', params.customerId)
        .andWhere('status', RewardsSummaryStatusEnum.ACTIVE)
        .sum('coins as total')
        .first();
      const totalBalance = Number(
        (totalBalanceResult as unknown as { $extras: { total: string } })?.$extras?.total ?? 0,
      );
      rewardsTransaction.balanceAfter = totalBalance;
      rewardsTransaction.balanceBefore = totalBalance - params.coins;
      rewardsTransaction.useTransaction(client);
      await rewardsTransaction.save();

      await client.commit();

      return { rewardsTransaction, rewardsSummaryId: summary.id };
    } catch (error) {
      await client.rollback();
      throw error;
    }
  }
}

export default new RewardsTransactionService();
