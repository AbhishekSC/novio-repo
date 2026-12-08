import { BaseCommand, flags } from '@adonisjs/core/ace';
import db from '@adonisjs/lucid/services/db';
import RewardsSummary from '#models/rewards_summary';
import RewardsTransaction from '#models/rewards_transaction';
import RewardsTransactionBreakup from '#models/rewards_transaction_breakup';
import {
  RewardsSummaryStatusEnum,
  RewardsTransactionPurposeEnum,
  RewardsTransactionStatusEnum,
  RewardsTransactionTypeEnum,
} from '#contracts/enums/rewards';

// Faithful port of customer-api's commands/SyncCustomerRewardsBalance.ts
// (`sync:customer-rewards-balance`) — an ops data-fix tool that recomputes a
// customer's ledger from their own transaction/breakup history. Fully
// self-contained (no bank API, no customer-api-only dependency), so it
// migrates here entirely, same as the expiry cron. Every rule below,
// including ones that look asymmetric (e.g. SBM accumulates while every
// other source is overwritten), is preserved exactly as the real code has
// it — not "fixed" during the port.
export default class SyncCustomerRewardsBalance extends BaseCommand {
  public static commandName = 'reward:sync-customer-rewards-balance';
  public static description = "Recompute a customer's reward ledger from their own transaction/breakup history";
  public static options = { startApp: true };

  @flags.array({ description: 'List of customer ids' })
  declare customerIds: string[];

  public async run(): Promise<void> {
    this.logger.info('PROCESS STARTED!!!');

    if (!this.customerIds?.length) {
      throw new Error('Please pass customer Ids');
    }

    for (const customerIdRaw of this.customerIds) {
      const customerId = Number(customerIdRaw);
      const promoCoinsResponse = await this.updateRewardsTransactionPromoExpireCoins(customerId);
      if (promoCoinsResponse.success) {
        await this.updateRewardsTransactions(customerId);
      }
    }

    this.logger.info('PROCESS COMPLETED!!!');
  }

  private async updateRewardsTransactionPromoExpireCoins(customerId: number): Promise<{ success: boolean }> {
    const rewardsSummaries = await RewardsSummary.query()
      .where('status', RewardsSummaryStatusEnum.EXPIRED)
      .andWhere('customerId', customerId)
      .orderBy('createdAt');

    if (!rewardsSummaries.length) {
      return { success: true };
    }

    const trx = await db.transaction();
    try {
      for (const rewardSummary of rewardsSummaries) {
        const rewardsBreakupResult = await RewardsTransactionBreakup.query({ client: trx })
          .innerJoin('tbl_rewards_transactions', 'tbl_rewards_transactions.id', 'tbl_rewards_transaction_breakups.rewards_transaction_id')
          .where('tbl_rewards_transaction_breakups.rewards_summary_id', rewardSummary.id)
          .andWhereNotIn('tbl_rewards_transactions.status', [
            RewardsTransactionStatusEnum.FAILED,
            RewardsTransactionStatusEnum.REFUND_SUCCESS,
          ])
          .andWhere('tbl_rewards_transactions.type', RewardsTransactionTypeEnum.DEBIT)
          .andWhereNot('tbl_rewards_transactions.purpose', RewardsTransactionPurposeEnum.PROMO_EXPIRED)
          .sum('tbl_rewards_transaction_breakups.coins as coins')
          .first();
        const alreadyDebitedCoins = Number(
          (rewardsBreakupResult as unknown as { $extras: { coins: string } })?.$extras?.coins ?? 0,
        );

        const breakupTransaction = await RewardsTransactionBreakup.query({ client: trx })
          .innerJoin('tbl_rewards_transactions', 'tbl_rewards_transactions.id', 'tbl_rewards_transaction_breakups.rewards_transaction_id')
          .where('tbl_rewards_transaction_breakups.rewards_summary_id', rewardSummary.id)
          .andWhere('tbl_rewards_transactions.purpose', RewardsTransactionPurposeEnum.PROMO_EXPIRED)
          .andWhere('tbl_rewards_transactions.type', RewardsTransactionTypeEnum.DEBIT)
          .first();

        const coins = rewardSummary.coins - alreadyDebitedCoins;
        if (breakupTransaction && coins) {
          await RewardsTransaction.query({ client: trx })
            .where('id', breakupTransaction.rewardsTransactionId)
            .update({ coins });

          await RewardsTransactionBreakup.query({ client: trx }).where('id', breakupTransaction.id).update({ coins });
        }
      }
      await trx.commit();
      return { success: true };
    } catch (error) {
      await trx.rollback();
      this.logger.error(`Failed: Promo expired rewards transactions. Error: ${(error as Error).message}`);
      return { success: false };
    }
  }

  private async updateRewardsTransactions(customerId: number): Promise<void> {
    let balanceBefore = 0;
    let balanceAfter = 0;
    const rewardSummaryObject: Record<number, { balance: number; spent: number; hold: number }> = {};

    const rewardsTransactions = await RewardsTransaction.query()
      .where('customerId', customerId)
      .andWhere('isDeleted', false)
      .orderBy('createdAt', 'asc');

    const trx = await db.transaction();
    try {
      for (const rewardsTransaction of rewardsTransactions) {
        const rewardsTransactionBreakups = await RewardsTransactionBreakup.query()
          .where('rewardsTransactionId', rewardsTransaction.id)
          .orderBy('createdAt', 'asc');

        for (const rewardsTransactionBreakup of rewardsTransactionBreakups) {
          const summaryId = rewardsTransactionBreakup.rewardsSummaryId;

          if (!rewardSummaryObject[summaryId]) {
            rewardSummaryObject[summaryId] = { balance: 0, spent: 0, hold: 0 };
          }

          if (rewardsTransaction.type === RewardsTransactionTypeEnum.CREDIT) {
            if (rewardsTransaction.source === 'SBM') {
              rewardSummaryObject[summaryId].balance += rewardsTransactionBreakup.coins;
            } else {
              rewardSummaryObject[summaryId].balance = rewardsTransactionBreakup.coins;
            }
          } else if (
            [RewardsTransactionStatusEnum.IN_PROGRESS, RewardsTransactionStatusEnum.REFUND_INITIATED].includes(
              rewardsTransaction.status,
            ) ||
            (rewardsTransaction.status === RewardsTransactionStatusEnum.FAILED && !rewardsTransaction.isCoinsRefunded)
          ) {
            rewardSummaryObject[summaryId].balance -= rewardsTransactionBreakup.coins;
            rewardSummaryObject[summaryId].hold = rewardsTransactionBreakup.coins + (rewardSummaryObject[summaryId].hold || 0);
          } else if (
            rewardsTransaction.type === RewardsTransactionTypeEnum.DEBIT &&
            rewardsTransaction.status === RewardsTransactionStatusEnum.COMPLETED &&
            rewardsTransaction.purpose !== RewardsTransactionPurposeEnum.PROMO_EXPIRED
          ) {
            rewardSummaryObject[summaryId].balance -= rewardsTransactionBreakup.coins;
            rewardSummaryObject[summaryId].spent = rewardsTransactionBreakup.coins + (rewardSummaryObject[summaryId].spent || 0);
          }
        }

        if (rewardsTransaction.type === RewardsTransactionTypeEnum.CREDIT) {
          balanceBefore = balanceAfter;
          balanceAfter = balanceBefore + rewardsTransaction.coins;
        } else if (
          [RewardsTransactionStatusEnum.FAILED, RewardsTransactionStatusEnum.REFUND_SUCCESS].includes(
            rewardsTransaction.status,
          )
        ) {
          balanceBefore = balanceAfter;
        } else if (rewardsTransaction.type === RewardsTransactionTypeEnum.DEBIT) {
          balanceBefore = balanceAfter;
          balanceAfter = balanceBefore - rewardsTransaction.coins;
        }

        await RewardsTransaction.query({ client: trx })
          .where('id', rewardsTransaction.id)
          .update({ balanceBefore, balanceAfter });
      }

      for (const [rewardSummaryId, data] of Object.entries(rewardSummaryObject)) {
        await RewardsSummary.query({ client: trx })
          .where('id', Number(rewardSummaryId))
          .update({ balance: data.balance, spent: data.spent, hold: data.hold });
      }

      await trx.commit();
    } catch (error) {
      await trx.rollback();
      this.logger.error(`Failed: reward transaction updated. Error: ${(error as Error).message}`);
    }
  }
}
