import { BaseCommand, flags } from '@adonisjs/core/build/standalone';

// Migrated to novio-reward-service (`reward:sync-customer-rewards-balance`)
// — this tool only ever recomputed local RewardsSummary/RewardsTransaction/
// RewardsTransactionBreakup rows, which now live in reward-service for the
// migrated EARN/BURN sources. Kept here, commented out, until the cutover
// is confirmed stable — not deleted yet, matching every other migrated
// piece of this project.
export default class SyncCustomerRewardsBalance extends BaseCommand {
  public static commandName = 'sync:customer-rewards-balance';

  public static description =
    'MOVED to novio-reward-service (reward:sync-customer-rewards-balance) — this command now only errors';

  @flags.numArray({ description: 'List of customer ids' })
  public customerIds: number[];

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  public async run(): Promise<void> {
    throw new Error(
      'sync:customer-rewards-balance has moved to novio-reward-service as reward:sync-customer-rewards-balance. ' +
        'Run it there instead — this command only ever touched local tables that no longer hold the real data for migrated sources.',
    );
  }

  // private async updateRewardsTransactionPromoExpireCoins(customerId: number): Promise<{ success: boolean }> {
  //   const rewardsSummaries = await RewardsSummary.query()
  //     .where({ status: RewardsSummaryStatusEnum.EXPIRED, customerId })
  //     .orderBy(RewardsSummary.columnName('createdAt'));
  //
  //   if (rewardsSummaries?.length) {
  //     const tnx = await Database.transaction();
  //     try {
  //       for (const rewardSummary of rewardsSummaries) {
  //         const rewardsBreakup = await RewardsTransactionBreakup.query()
  //           .select([Database.raw(`SUM(${RewardsTransactionBreakup.queryColumn('coins')}) as coins`)])
  //           .pojo<{ coins: number }>()
  //           .innerJoin(
  //             RewardsTransaction.table,
  //             RewardsTransaction.queryColumn('id'),
  //             RewardsTransactionBreakup.queryColumn('rewardsTransactionId'),
  //           )
  //           .where(RewardsTransactionBreakup.queryColumn('rewardsSummaryId'), rewardSummary.id)
  //           .andWhereNotIn(RewardsTransaction.queryColumn('status'), [
  //             RewardsTransactionStatusEnum.FAILED,
  //             RewardsTransactionStatusEnum.REFUND_SUCCESS,
  //           ])
  //           .andWhere(RewardsTransaction.queryColumn('type'), RewardsTransactionTypeEnum.DEBIT)
  //           .andWhereNot(RewardsTransaction.queryColumn('purpose'), RewardsTransactionPurposeEnum.PROMO_EXPIRED)
  //           .first();
  //
  //         const breakupTransactions = await RewardsTransactionBreakup.query()
  //           .innerJoin(
  //             RewardsTransaction.table,
  //             RewardsTransaction.queryColumn('id'),
  //             RewardsTransactionBreakup.queryColumn('rewardsTransactionId'),
  //           )
  //           .where(RewardsTransactionBreakup.queryColumn('rewardsSummaryId'), rewardSummary.id)
  //           .andWhere(RewardsTransaction.queryColumn('purpose'), RewardsTransactionPurposeEnum.PROMO_EXPIRED)
  //           .andWhere(RewardsTransaction.queryColumn('type'), RewardsTransactionTypeEnum.DEBIT)
  //           .first();
  //
  //         const coins = rewardSummary.coins - (rewardsBreakup?.coins || 0);
  //         if (breakupTransactions && coins) {
  //           await RewardsTransaction.query()
  //             .useTransaction(tnx)
  //             .update({
  //               coins,
  //             })
  //             .where({ id: breakupTransactions.rewardsTransactionId });
  //
  //           await RewardsTransactionBreakup.query()
  //             .useTransaction(tnx)
  //             .update({
  //               coins,
  //             })
  //             .where({ id: breakupTransactions.id });
  //         }
  //       }
  //       await tnx.commit();
  //       return { success: true };
  //     } catch (error) {
  //       await tnx.rollback();
  //       this.logger.error(`Failed: Promo expired rewards transactions. Error: ${error.message}`);
  //       return { success: false };
  //     }
  //   }
  //   return { success: true };
  // }
  //
  // private async updateRewardsTransactions(customerId: number): Promise<void> {
  //   let balanceBefore = 0;
  //   let balanceAfter = 0;
  //   const rewardSummaryObject: Record<
  //     string,
  //     {
  //       balance: number;
  //       spent?: number;
  //       hold?: number;
  //     }
  //   > = {};
  //
  //   const rewardsTransactions = await RewardsTransaction.query()
  //     .where(RewardsTransaction.columnName('customerId'), customerId)
  //     .andWhere(RewardsTransaction.columnName('isDeleted'), false)
  //     .orderBy(RewardsTransaction.columnName('createdAt'), 'asc');
  //
  //   const tnx = await Database.transaction();
  //   try {
  //     if (rewardsTransactions.length) {
  //       for (const rewardsTransaction of rewardsTransactions) {
  //         const rewardsTransactionBreakups = await RewardsTransactionBreakup.query()
  //           .where(RewardsTransactionBreakup.queryColumn('rewardsTransactionId'), rewardsTransaction.id)
  //           .orderBy(RewardsTransactionBreakup.queryColumn('createdAt'), 'asc');
  //
  //         for (const rewardsTransactionBreakup of rewardsTransactionBreakups) {
  //           const summaryId = rewardsTransactionBreakup.rewardsSummaryId;
  //
  //           if (!rewardSummaryObject[summaryId]) {
  //             rewardSummaryObject[summaryId] = { balance: 0, spent: 0, hold: 0 };
  //           }
  //
  //           if (rewardsTransaction.type === RewardsTransactionTypeEnum.CREDIT) {
  //             if (rewardsTransaction.source === 'SBM') {
  //               rewardSummaryObject[summaryId].balance += rewardsTransactionBreakup.coins;
  //             } else {
  //               rewardSummaryObject[summaryId].balance = rewardsTransactionBreakup.coins;
  //             }
  //           } else if (
  //             [RewardsTransactionStatusEnum.IN_PROGRESS, RewardsTransactionStatusEnum.REFUND_INITIATED].includes(
  //               rewardsTransaction.status,
  //             ) ||
  //             (rewardsTransaction.status === RewardsTransactionStatusEnum.FAILED && !rewardsTransaction.isCoinsRefunded)
  //           ) {
  //             rewardSummaryObject[summaryId].balance -= rewardsTransactionBreakup.coins;
  //             rewardSummaryObject[summaryId].hold =
  //               rewardsTransactionBreakup.coins + (rewardSummaryObject[summaryId].hold || 0);
  //           } else if (
  //             rewardsTransaction.type === RewardsTransactionTypeEnum.DEBIT &&
  //             rewardsTransaction.status === RewardsTransactionStatusEnum.COMPLETED &&
  //             rewardsTransaction.purpose !== RewardsTransactionPurposeEnum.PROMO_EXPIRED
  //           ) {
  //             rewardSummaryObject[summaryId].balance -= rewardsTransactionBreakup.coins;
  //             rewardSummaryObject[summaryId].spent =
  //               rewardsTransactionBreakup.coins + (rewardSummaryObject[summaryId].spent || 0);
  //           }
  //         }
  //
  //         if (rewardsTransaction.type === RewardsTransactionTypeEnum.CREDIT) {
  //           balanceBefore = balanceAfter;
  //           balanceAfter = balanceBefore + rewardsTransaction.coins;
  //         } else if (
  //           [RewardsTransactionStatusEnum.FAILED, RewardsTransactionStatusEnum.REFUND_SUCCESS].includes(
  //             rewardsTransaction.status,
  //           )
  //         ) {
  //           balanceBefore = balanceAfter;
  //         } else if (rewardsTransaction.type === RewardsTransactionTypeEnum.DEBIT) {
  //           balanceBefore = balanceAfter;
  //           balanceAfter = balanceBefore - rewardsTransaction.coins;
  //         }
  //
  //         await RewardsTransaction.query()
  //           .useTransaction(tnx)
  //           .update({
  //             balanceBefore,
  //             balanceAfter,
  //           })
  //           .where({ id: rewardsTransaction.id });
  //       }
  //     }
  //
  //     if (Object.keys(rewardSummaryObject).length) {
  //       for (const rewardSummaryId in rewardSummaryObject) {
  //         const data = rewardSummaryObject[rewardSummaryId];
  //         await Database.rawQuery(
  //           `UPDATE ${RewardsSummary.table} set balance=${data.balance}, spent=${data.spent}, hold=${data.hold} where id=${rewardSummaryId}`,
  //         ).useTransaction(tnx);
  //       }
  //     }
  //     await tnx.commit();
  //   } catch (error) {
  //     await tnx.rollback();
  //     this.logger.error(`Failed: reward transaction updated. Error: ${error.message}`);
  //   }
  // }
}
