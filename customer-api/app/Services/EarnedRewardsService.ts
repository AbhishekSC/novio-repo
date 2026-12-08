import RewardsTransaction from 'App/Models/RewardsTransaction';
import RewardsSummary from 'App/Models/RewardsSummary';
import RewardsTransactionBreakup from 'App/Models/RewardsTransactionBreakup';
import { RewardsSourceEnum, RewardsTransactionPurposeEnum, RewardsTransactionTypeEnum } from 'Contracts/enums/Rewards';
import RewardServiceReadClient from './RewardServiceReadClient';
// Only used by the now-commented-out updateRewardCoins below.
// import RewardsTransactionService from './RewardsTransactionService';
import Database, { TransactionClientContract } from '@ioc:Adonis/Lucid/Database';
import CustomerService from './CustomerService';
import { SbmRewardsPointType } from 'App/Libraries/Spense/contract';
import SpenseService, { SpenseStatusEnum } from 'App/Libraries/Spense';
import { validator } from '@ioc:Adonis/Core/Validator';
import RewardsSummaryUpdateValidator from 'App/Validators/Models/RewardsSummaryUpdateValidator';
import DcbBurnRewardsRow from 'App/Models/DcbBurnRewardsRow';
import DcbCustomerDetail from 'App/Models/DcbCustomerDetail';
import _ from 'lodash';
import { logger } from 'elastic-apm-node';
import { DateTime } from 'luxon';
import UsageSyncResultProducer from 'App/Kafka/Producers/UsageSyncResultProducer';

export type SbmEarnedCoinTransactionsType = {
  user: string;
  points_type: SbmRewardsPointType[];
};

export type EarnedRewardsPayloadType = {
  customerId: number;
  payload: SbmEarnedCoinTransactionsType | Record<string, unknown>;
  earnedDate: Date;
  source: RewardsSourceEnum;
};

class EarnedRewardsService {
  public async updateCoinRedemption({
    customerId,
    rewardsTransactionId,
  }: {
    customerId: number;
    rewardsTransactionId: number;
    // trx no longer used — the local BookingTransaction/CustomerReward write
    // this shared with its caller's transaction moved to a reward-service
    // bridge call, which can't participate in a local trx anyway.
    trx?: TransactionClientContract;
  }): Promise<void> {
    try {
      let sbmRedeemedCoins = 0;
      let dcbRedeemedCoins = 0;

      // RewardsTransaction/RewardsTransactionBreakup/RewardsSummary/
      // CustomerReward/BookingTransaction all now live in reward-service —
      // bridge instead of the local queries this used to run, which always
      // found nothing for any post-migration rewardsTransactionId (the only
      // live caller, commands/SyncCoinBurn.ts, was silently processing 0
      // rows as a result). The actual SBM/DCB burn execution below (bank API
      // calls, DCB SFTP row) is unchanged — still customer-api-owned.
      const context = await RewardServiceReadClient.getRewardsRedemptionContext(rewardsTransactionId, customerId);

      if (!context) {
        throw `Rewards Transaction is not completed yet`;
      }

      if (context.purpose === RewardsTransactionPurposeEnum.FLIGHT_BOOKING && !context.bookingTransactionId) {
        throw `Booking Transaction not found for rewardTransactionId ${context.id}`;
      }

      const customer = await CustomerService.getCustomer({ customerId });

      // Separate SBM and DCB coins
      for (const breakup of context.breakups) {
        if (breakup.source === RewardsSourceEnum.SBM) {
          sbmRedeemedCoins += breakup.coins;
        } else if (breakup.source === RewardsSourceEnum.DCB) {
          dcbRedeemedCoins += breakup.coins;
        }
      }

      // Handle SBM burn (existing logic) — rewardTransaction's shape here
      // only needs what SpenseService.sbmRewardsBurn actually reads (id,
      // createdAt); it no longer needs to be a full local model instance.
      const shouldSkipSbmBurn =
        context.purpose === RewardsTransactionPurposeEnum.FLIGHT_BOOKING && !!context.isSbmCoinUsageSynced;

      if (sbmRedeemedCoins > 0 && !shouldSkipSbmBurn) {
        try {
          const rewardBurnResponse = await SpenseService.sbmRewardsBurn({
            customer,
            redeemedCoins: sbmRedeemedCoins,
            rewardTransaction: { id: context.id, createdAt: DateTime.fromISO(context.createdAt) },
          });

          if (rewardBurnResponse.status === SpenseStatusEnum.SUCCESS) {
            if (context.purpose === RewardsTransactionPurposeEnum.VOUCHER_PURCHASE) {
              await RewardServiceReadClient.markSbmCoinUsageSynced(context.id);
            } else if (context.purpose === RewardsTransactionPurposeEnum.FLIGHT_BOOKING) {
              await RewardServiceReadClient.markSbmCoinUsageSynced(context.id, context.bookingTransactionId as number);
            }
          }
        } catch (error) {}
      }

      // Handle DCB burn - create entry in burn raw table for later SFTP upload
      if (dcbRedeemedCoins > 0) {
        // Get DCB customer details to retrieve prospect ID (dcbSpenseUserId)
        const dcbCustomerDetail = await DcbCustomerDetail.findOneBy({ customerId: customer.id });

        if (dcbCustomerDetail && dcbCustomerDetail.entityId) {
          const existingBurnRecord = await DcbBurnRewardsRow.findOneBy({
            entityId: dcbCustomerDetail.entityId,
            customerId: customer.id,
            rewardBurn: dcbRedeemedCoins,
            burnDate: DateTime.fromISO(context.createdAt),
            rewardTransactionId: context.id,
            ...(context.bookingTransactionId !== null && {
              bookingTransactionId: context.bookingTransactionId,
            }),
            ...(context.customerRewardId !== null && {
              customerRewardId: context.customerRewardId,
            }),
          });

          if (existingBurnRecord) {
            logger.info(
              `Duplicate DCB burn record. customerId=${customer.id}, rewardTxnId=${context.id}. Skipped.`,
            );
            return;
          }

          await DcbBurnRewardsRow.create({
            entityId: dcbCustomerDetail.entityId,
            customerId: customer.id,
            rewardBurn: dcbRedeemedCoins,
            burnDate: DateTime.fromISO(context.createdAt),
            rewardTransactionId: context.id,
            bookingTransactionId: context.bookingTransactionId ?? undefined,
            customerRewardId: context.customerRewardId ?? undefined,
            includedInFile: false,
            uploadedToSftp: false,
          });

          // TODO: Set isDcbCoinUsageSynced to true when SFTP upload succeeds
          // This should be done in the SFTP upload service/queue when uploadedToSftp is set to true
          // For now, marking as synced immediately since burn record is created
          // await CustomerReward.updateOneBy(
          //   { rewardTransactionId: rewardTransaction.id },
          //   { isDcbCoinUsageSynced: true },
          // );
        }
      }
    } catch (error) {
      throw error;
    }
  }

  /**
   * Bank burn-sync for voucher-purchase BURN, which has migrated to
   * novio-reward-service — the RewardsTransaction/RewardsTransactionBreakup
   * rows updateCoinRedemption() above reads no longer exist locally for
   * this case. reward-service already resolves the exact per-source coin
   * amount and fires one usage-sync-back event per source, so this consumes
   * that event directly instead of re-deriving it from local tables.
   * updateCoinRedemption() above is untouched and still serves OnArrival,
   * which hasn't migrated.
   */
  public async syncCoinBurnFromRewardService(payload: {
    customerId: number;
    source: RewardsSourceEnum;
    coinsSpent: number;
    rewardTransactionId: number;
    voucherId?: string;
    entityId?: string;
    customerRewardId?: number;
  }): Promise<void> {
    const { customerId, source, coinsSpent, rewardTransactionId, entityId, customerRewardId } = payload;
    if (coinsSpent <= 0) {
      return;
    }

    const customer = await CustomerService.getCustomer({ customerId });
    const rewardTransactionStub = { id: rewardTransactionId, createdAt: DateTime.now() };

    if (source === RewardsSourceEnum.SBM) {
      try {
        const rewardBurnResponse = await SpenseService.sbmRewardsBurn({
          customer,
          redeemedCoins: coinsSpent,
          rewardTransaction: rewardTransactionStub,
        });

        if (rewardBurnResponse.status === SpenseStatusEnum.SUCCESS) {
          // Report back to reward-service, which now owns CustomerReward —
          // the old local CustomerReward.updateOneBy() here matched zero
          // rows for any post-migration purchase.
          await UsageSyncResultProducer.send({
            source: RewardsSourceEnum.SBM,
            rewardTransactionId,
            synced: true,
          });
        }
      } catch (error) {
        logger.error(
          `SBM burn-sync failed for rewardTransactionId=${rewardTransactionId}, customerId=${customer.id}: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      }
    }

    if (source === RewardsSourceEnum.DCB) {
      if (!entityId) {
        logger.error(`DCB burn-sync missing entityId for rewardTransactionId=${rewardTransactionId}`);
        return;
      }

      const existingBurnRecord = await DcbBurnRewardsRow.findOneBy({
        entityId,
        customerId: customer.id,
        rewardBurn: coinsSpent,
        rewardTransactionId,
      });

      if (existingBurnRecord) {
        logger.info(`Duplicate DCB burn record. customerId=${customer.id}, rewardTxnId=${rewardTransactionId}. Skipped.`);
        return;
      }

      await DcbBurnRewardsRow.create({
        entityId,
        customerId: customer.id,
        rewardBurn: coinsSpent,
        burnDate: rewardTransactionStub.createdAt,
        rewardTransactionId,
        // Real value when reward-service had one (Airpay auto-assigned-reward
        // flow), undefined otherwise (plain purchase) — carried across as-is,
        // never re-derived from novio-api's own retired CustomerReward table.
        customerRewardId,
        includedInFile: false,
        uploadedToSftp: false,
      });
    }

    // reward-service's UsageSyncBackProducer fires for every non-promotional
    // source; SBM and DCB are the only ones with a real burn-sync mechanism
    // (a live bank API call, a settlement file row). UPI and IOB have none
    // today — logged rather than silently dropped, so a real gap here is
    // observable instead of invisible. Not inventing a sync mechanism for
    // them without a confirmed spec for what either bank actually needs.
    if (source !== RewardsSourceEnum.SBM && source !== RewardsSourceEnum.DCB) {
      logger.warn(
        `No burn-sync handling for source=${source}, rewardTransactionId=${rewardTransactionId}, customerId=${customer.id} — coins spent but not synced back.`,
      );
    }
  }

  // Migrated to novio-reward-service (EarnedRewardsHandler + RewardsTransactionService
  // there faithfully port this same points_type-summing + revert-then-credit logic).
  // EarnedRewardsQueue now forwards via RewardServiceEarnTriggerProducer instead.
  // Kept here, commented out, until the cutover is confirmed stable — not deleted yet.
  // public async updateRewardCoins(userCoinDetails: EarnedRewardsPayloadType): Promise<RewardsTransaction | null> {
  //   const payload = userCoinDetails.payload as SbmEarnedCoinTransactionsType;
  //
  //   const totalCoinsEarned = _.sumBy(payload.points_type, (data) => (Number(data.value) ? Number(data.value) : 0));
  //
  //   if (!totalCoinsEarned) {
  //     return null;
  //   }
  //
  //   await this.revertRewardsEarnedTransactions({
  //     customerId: userCoinDetails.customerId,
  //     earnedDate: userCoinDetails.earnedDate,
  //     source: userCoinDetails.source,
  //   });
  //
  //   const { rewardsTransaction } = await RewardsTransactionService.creditRewardsTransaction({
  //     payload: {
  //       customerId: userCoinDetails.customerId,
  //       source: userCoinDetails.source,
  //       coins: Math.round(totalCoinsEarned),
  //       type: RewardsTransactionTypeEnum.CREDIT,
  //       purpose: RewardsTransactionPurposeEnum.REWARDS_EARNED,
  //       earnedDate: userCoinDetails.earnedDate,
  //     },
  //   });
  //
  //   return rewardsTransaction;
  // }

  public async revertRewardsEarnedTransactions({
    customerId,
    earnedDate,
    source,
    transactionId,
    entityId,
    trx: externalTrx,
  }: {
    customerId: number;
    earnedDate: Date;
    source: RewardsSourceEnum;
    transactionId?: string;
    entityId?: string;
    trx?: TransactionClientContract;
  }): Promise<void> {
    // Use external transaction if provided, otherwise create a new one
    const shouldManageTransaction = !externalTrx;
    const trx = externalTrx || (await Database.transaction());
    try {
      // Build query to find previous earned coins transactions
      const query = RewardsTransaction.query()
        .where(RewardsTransaction.queryColumn('customerId'), customerId)
        .andWhere(RewardsTransaction.queryColumn('type'), RewardsTransactionTypeEnum.CREDIT)
        .andWhere(RewardsTransaction.queryColumn('purpose'), RewardsTransactionPurposeEnum.REWARDS_EARNED)
        .andWhere(RewardsTransaction.queryColumn('source'), source)
        .andWhere(RewardsTransaction.queryColumn('isDeleted'), false)
        .andWhere(RewardsTransaction.queryColumn('earnedDate'), earnedDate);

      // For DCB, add additional filters for transactionId and entityId if provided
      if (source === RewardsSourceEnum.DCB && transactionId && entityId) {
        query
          .andWhere(RewardsTransaction.queryColumn('dcbTransactionId'), transactionId)
          .andWhere(RewardsTransaction.queryColumn('dcbEntityId'), entityId);
      }

      const previousEarnedCoinsTransactions = await query;

      for (const transaction of previousEarnedCoinsTransactions) {
        const rewardsSummary = await RewardsSummary.findOneBy({
          customerId: transaction.customerId,
          source: transaction.source,
        });

        if (!rewardsSummary) {
          continue;
        }

        const validatedData = await validator.validate(
          new RewardsSummaryUpdateValidator({
            coins: rewardsSummary.coins - transaction.coins,
          }),
        );

        await RewardsSummary.query()
          .useTransaction(trx)
          .update({
            coins: validatedData.coins,
          })
          .where({ id: rewardsSummary.id });

        await RewardsTransaction.query().useTransaction(trx).update({ isDeleted: true }).where({ id: transaction.id });

        await RewardsTransactionBreakup.query()
          .useTransaction(trx)
          .update({ isDeleted: true })
          .where({ rewardsTransactionId: transaction.id, rewardsSummaryId: rewardsSummary.id });
      }

      // Only commit if we created the transaction internally
      if (shouldManageTransaction) {
        await trx.commit();
      }
    } catch (error) {
      // Only rollback if we created the transaction internally
      if (shouldManageTransaction) {
        await trx.rollback();
      }
      throw error;
    }
  }
}

export default new EarnedRewardsService();
