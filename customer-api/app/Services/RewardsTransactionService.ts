import Database, { TransactionClientContract } from '@ioc:Adonis/Lucid/Database';
import RewardsSummary from 'App/Models/RewardsSummary';
import RewardsTransaction from 'App/Models/RewardsTransaction';
import RewardsTransactionBreakup from 'App/Models/RewardsTransactionBreakup';
import VoucherMaster from 'App/Models/VoucherMaster';
import { DateTime } from 'luxon';
// Only used by the now-commented-out BURN methods below (migrated to
// novio-reward-service — see RewardsBurnTransactionService there).
// import UnProcessableException from 'App/Exceptions/UnProcessableException';
import {
  RewardsTransactionTypeEnum,
  RewardsTransactionPurposeEnum,
  RewardsSummaryTypeEnum,
  RewardsTransactionStatusEnum,
  RewardsSummaryStatusEnum,
  RewardsSourceEnum,
} from 'Contracts/enums/Rewards';
// import CustomerReward from 'App/Models/CustomerReward';
// import { RewardsStatusEnum } from 'Contracts/enums/Vouchers';
import { ModelAttributes } from '@ioc:Adonis/Lucid/Orm';
import { validator } from '@ioc:Adonis/Core/Validator';
// import EarnedRewardsService from './EarnedRewardsService';
import RewardsTransactionCreateValidator from 'App/Validators/Models/RewardsTransactionCreateValidator';
import RewardsSummaryUpdateValidator from 'App/Validators/Models/RewardsSummaryUpdateValidator';
import RewardsSummaryCreateValidator from 'App/Validators/Models/RewardsSummaryCreateValidator';
import RewardsTransactionBreakupCreateValidator from 'App/Validators/Models/RewardsTransactionBreakupCreateValidator';
import RewardsService from './RewardsService';
import RewardsSummaryService from './RewardsSummaryService';
import { CountType } from 'Contracts/types/Core';
import RewardMilestoneService from './RewardMilestoneService';
// import { TRAVEL_PROMO_COINS_SOURCE } from 'Contracts/constants/OnArrival';
// Only used by the now-commented-out creditNovioCoinsForOliveUpiTransaction below.
// import { OliveUserTransactionType } from 'Contracts/enums/OliveUpi';

type CreateRewardsTransactionType = {
  customerId: number;
  coins: number;
  amount?: number;
  type: RewardsTransactionTypeEnum;
  purpose: RewardsTransactionPurposeEnum;
  source?: string;
  displayMessage?: string;
  voucherId?: string;
  transactionId?: number;
  upiTransactionId?: string;
  startDate?: DateTime;
  endDate?: DateTime;
  earnedDate?: Date;
  meta?: {
    voucher?: ModelAttributes<VoucherMaster>;
    tier?: string;
    milestone?: number;
    remark?: string;
    // DCB specific metadata
    dcbEarnedRewards?: {
      rowId: number;
      transactionId: string;
      entityId: string;
      fromDate: string;
      toDate: string;
      reportingDate: string;
      rowNumber: number;
      fileLogId?: number;
    };
    upiTransactionId?: string;
    upiTransactionAmount?: number;
  };
  createdAt?: DateTime;
  // DCB Earned Rewards specific columns
  dcbTransactionId?: string;
  dcbEntityId?: string;
};

// Only used by the now-commented-out BURN methods below.
// type CoinRedemptionDataType = {
//   summaryId: number;
//   requiredCoins: number;
//   availableCoins: number;
//   type: RewardsSummaryTypeEnum;
//   source: string;
//   startDate?: DateTime;
//   endDate?: DateTime;
// };
//
// type CoinRedemptionDetailsType = {
//   coinDetails: CoinRedemptionDataType[];
//   promotionalCoins: number;
//   coins: number;
// };

export type HandleRewardsTransactionResponseType = {
  rewardsTransaction: RewardsTransaction;
  rewardSummaryDetails: {
    rewardsSummaryId: number;
    status: RewardsSummaryStatusEnum;
    type: RewardsSummaryTypeEnum;
    createdAt: DateTime;
  };
};

class RewardsTransactionService {
  public async creditRewardsTransaction({
    payload,
    trx,
  }: {
    payload: CreateRewardsTransactionType;
    trx?: TransactionClientContract;
  }): Promise<HandleRewardsTransactionResponseType> {
    const response = await this.handleTransaction({ payload, trx });
    if (!trx) {
      await RewardMilestoneService.handleRewardBonusAllocation(payload.customerId);
    }
    return response;
  }

  public async handleTransaction({
    payload,
    trx,
  }: {
    payload: CreateRewardsTransactionType;
    trx?: TransactionClientContract;
  }): Promise<HandleRewardsTransactionResponseType> {
    const isTransaction = !!trx;
    trx = trx ?? (await Database.transaction({ isolationLevel: 'read uncommitted' }));

    try {
      const { startDate, endDate, earnedDate, ...data } = payload;

      if (
        earnedDate &&
        data.purpose === RewardsTransactionPurposeEnum.REWARDS_EARNED &&
        data.source !== RewardsSourceEnum.IOB
      ) {
        data.createdAt = DateTime.fromJSDate(earnedDate).endOf('day');
      }

      const rewardsTransactionValidatedData = (await validator.validate(
        new RewardsTransactionCreateValidator({
          ...data,
          status: RewardsTransactionStatusEnum.COMPLETED,
          earnedDate,
        }),
      )) as Partial<RewardsTransaction>;

      const rewardsTransaction = await RewardsTransaction.create(
        {
          ...rewardsTransactionValidatedData,
          earnedDate: rewardsTransactionValidatedData.earnedDate,
        },
        { client: trx },
      );

      let rewardSummaryDetails = {} as {
        rewardsSummaryId: number;
        status: RewardsSummaryStatusEnum;
        type: RewardsSummaryTypeEnum;
        createdAt: DateTime;
      };
      if (data.purpose === RewardsTransactionPurposeEnum.PROMO_EARNED) {
        const validatedData = await validator.validate(
          new RewardsSummaryCreateValidator({
            customerId: data.customerId,
            coins: data.coins,
            source: data.source,
            type: RewardsSummaryTypeEnum.PROMOTIONAL,
            startDate,
            endDate,
            status: RewardsSummaryStatusEnum.ACTIVE,
          }),
        );
        const rewardsSummary = await RewardsSummary.create(validatedData, { client: trx });
        rewardSummaryDetails = {
          rewardsSummaryId: rewardsSummary.id,
          status: rewardsSummary.status,
          type: rewardsSummary.type,
          createdAt: rewardsSummary.createdAt,
        };
      } else {
        const [{ sum: total }] = await RewardsTransaction.query()
          .pojo<{ sum: number }>()
          .where(RewardsTransaction.queryColumn('customerId'), payload.customerId)
          .andWhere(RewardsTransaction.queryColumn('source'), payload.source as string)
          .andWhere(RewardsTransaction.queryColumn('type'), RewardsTransactionTypeEnum.CREDIT)
          .andWhere(RewardsTransaction.queryColumn('status'), RewardsTransactionStatusEnum.COMPLETED)
          .andWhere(RewardsTransaction.queryColumn('isDeleted'), false)
          .sum(RewardsTransaction.columnName('coins'));

        const rewardsSummaryData = await RewardsSummary.findOneBy({
          customerId: data.customerId,
          source: data.source,
        });

        if (rewardsSummaryData) {
          const validatedData = await validator.validate(
            new RewardsSummaryUpdateValidator({
              coins: total + data.coins,
            }),
          );

          rewardsSummaryData.coins = validatedData.coins || 0;
          await rewardsSummaryData.useTransaction(trx).save();
          rewardSummaryDetails = {
            rewardsSummaryId: rewardsSummaryData.id,
            status: rewardsSummaryData.status,
            type: rewardsSummaryData.type,
            createdAt: rewardsSummaryData.createdAt,
          };
        } else {
          const validatedData = await validator.validate(
            new RewardsSummaryCreateValidator({
              customerId: data.customerId,
              coins: data.coins,
              source: data.source,
              type: RewardsSummaryTypeEnum.USAGE,
              status: RewardsSummaryStatusEnum.ACTIVE,
            }),
          );

          const rewardsSummary = await RewardsSummary.create(validatedData, { client: trx });
          rewardSummaryDetails = {
            rewardsSummaryId: rewardsSummary.id,
            status: rewardsSummary.status,
            type: rewardsSummary.type,
            createdAt: rewardsSummary.createdAt,
          };
        }
      }

      if (rewardSummaryDetails.rewardsSummaryId) {
        const validatedData = await validator.validate(
          new RewardsTransactionBreakupCreateValidator({
            coins: data.coins,
            rewardsSummaryId: rewardSummaryDetails.rewardsSummaryId,
            rewardsTransactionId: rewardsTransaction.id,
          }),
        );
        await RewardsTransactionBreakup.create(validatedData, { client: trx });
      }

      if (!isTransaction) {
        await trx.commit();

        await this.updateBalanceBeforeAndAfterValue(rewardsTransaction);

        await RewardsSummaryService.triggerRewardsSummaryEvents({
          customerId: data.customerId,
          status: rewardSummaryDetails.status,
          type: rewardSummaryDetails.type,
          createdAt: rewardSummaryDetails.createdAt,
        });
      }

      return { rewardsTransaction, rewardSummaryDetails };
    } catch (error) {
      if (!isTransaction) {
        await trx.rollback();
      }
      throw error;
    }
  }

  /* Migrated to novio-reward-service (RewardsBurnTransactionService there faithfully
   * ports getCoinRedemptionDetails/initiateRewardPurchaseTransaction/
   * completeRewardPurchaseTransaction/cancelRewardTransaction/refundRewardPurchaseTransaction/
   * updateRewardRefundStatusToSuccess, exposed over a new internal HTTP API since
   * voucher purchase is synchronous, unlike every async EARN path). Callers now go
   * through RewardServiceBurnClient instead. Kept here, commented out, until the
   * cutover is confirmed stable — not deleted yet.
  public async getCoinRedemptionDetails(
    voucherId: string,
    customerId: number,
    requiredCoinsValue?: number,
  ): Promise<CoinRedemptionDetailsType> {
    let requiredCoins = requiredCoinsValue;

    if (typeof requiredCoins !== 'number') {
      const voucher = await VoucherMaster.findOneBy({ id: voucherId });

      if (!voucher) {
        throw new UnProcessableException('Voucher not found');
      }

      requiredCoins = voucher.coins;
    }

    if (!requiredCoins || requiredCoins <= 0) {
      return {
        coinDetails: [],
        promotionalCoins: 0,
        coins: 0,
      };
    }

    const currentDateStart = DateTime.now().startOf('day').toUTC().toSQL();
    const customerCoinDetails = await RewardsSummary.query()
      .where(RewardsSummary.columnName('customerId'), customerId)
      .andWhereIn(RewardsSummary.columnName('status'), [RewardsSummaryStatusEnum.ACTIVE])
      .andWhereNot(RewardsSummary.columnName('source'), TRAVEL_PROMO_COINS_SOURCE)
      .andWhere((whereQuery) => {
        whereQuery
          .andWhere((andWhere) => {
            andWhere
              .where(RewardsSummary.queryColumn('startDate'), '<=', currentDateStart as string)
              .andWhere(RewardsSummary.queryColumn('endDate'), '>=', currentDateStart as string);
          })
          .orWhereNull(RewardsSummary.queryColumn('endDate'));
      })
      .orderByRaw(
        `
          CASE
            WHEN ${RewardsSummary.queryColumn('type')} = 'PROMOTIONAL' THEN 0
            ELSE 1
          END
        `,
      )
      .orderBy(RewardsSummary.columnName('endDate'), 'asc');

    const redemptionData: CoinRedemptionDetailsType = {
      coinDetails: [],
      promotionalCoins: 0,
      coins: 0,
    };

    for (const coinEntry of customerCoinDetails) {
      if (requiredCoins <= 0) {
        break;
      }

      const availableCoins = coinEntry.balance ?? 0;
      const coinsToUse = Math.min(requiredCoins, availableCoins);

      if (coinsToUse <= 0) {
        continue;
      }

      const coinData = {
        summaryId: coinEntry.id,
        requiredCoins: coinsToUse,
        availableCoins: coinEntry.balance,
        type: coinEntry.type,
        source: coinEntry.source,
        startDate: coinEntry?.startDate,
        endDate: coinEntry?.endDate,
      };

      redemptionData.coinDetails.push(coinData);
      if (coinEntry.type === RewardsSummaryTypeEnum.PROMOTIONAL) {
        redemptionData.promotionalCoins += coinsToUse;
      } else {
        redemptionData.coins += coinsToUse;
      }

      requiredCoins -= coinsToUse;
    }

    if (requiredCoins) {
      throw new UnProcessableException('Insufficient coins.');
    }

    return redemptionData;
  }

  public async initiateRewardPurchaseTransaction(payload: CreateRewardsTransactionType): Promise<void> {
    const redemptionData = await this.getCoinRedemptionDetails(
      payload.voucherId as string,
      payload.customerId,
      payload.coins,
    );

    try {
      const rewardsTransaction = await RewardsTransaction.validateCreate({
        ...payload,
        status: RewardsTransactionStatusEnum.IN_PROGRESS,
      });

      for (const coinEntry of redemptionData.coinDetails) {
        const rewardsSummaryResponse = await RewardsSummary.findOneBy({
          id: coinEntry.summaryId,
        });

        if (!rewardsSummaryResponse) {
          throw `Rewards summary not found for ID: ${coinEntry.summaryId}`;
        }

        const newHold = coinEntry.requiredCoins + (rewardsSummaryResponse.hold || 0);

        await RewardsSummaryService.updateRewardsSummary(rewardsSummaryResponse, { hold: newHold });

        await RewardsTransactionBreakup.validateCreate({
          coins: coinEntry.requiredCoins,
          rewardsSummaryId: coinEntry.summaryId,
          rewardsTransactionId: rewardsTransaction.id,
        });
      }
      await this.updateBalanceBeforeAndAfterValue(rewardsTransaction);
    } catch (error) {
      throw error;
    }
  }

  public async completeRewardPurchaseTransaction(rewardTransactionId: number): Promise<void> {
    try {
      const rewardTransaction = await RewardsTransaction.find(rewardTransactionId);

      if (!rewardTransaction) {
        throw `Rewards Transaction not found for ID: ${rewardTransactionId}`;
      }

      if (rewardTransaction?.status === RewardsTransactionStatusEnum.COMPLETED) {
        throw `Rewards Transaction already Completed`;
      }

      const rewardTransactionBreakups = await RewardsTransactionBreakup.findManyBy({
        rewardsTransactionId: rewardTransaction.id,
        isDeleted: false,
      });

      for (const transactionBreakup of rewardTransactionBreakups) {
        const rewardsSummaryResponse = await RewardsSummary.findOneBy({
          id: transactionBreakup.rewardsSummaryId,
        });

        if (!rewardsSummaryResponse) {
          throw `Rewards summary not found for ID: ${transactionBreakup.rewardsSummaryId}`;
        }

        let newHold = (rewardsSummaryResponse.hold || 0) - transactionBreakup.coins;
        let newSpent = (rewardsSummaryResponse.spent || 0) + transactionBreakup.coins;

        if (newHold < 0) {
          newHold = 0;
          newSpent = rewardsSummaryResponse.coins - rewardsSummaryResponse.balance;
        }

        await RewardsSummaryService.updateRewardsSummary(rewardsSummaryResponse, { hold: newHold, spent: newSpent });
      }

      await RewardsTransaction.validateUpdate(rewardTransaction.id, {
        status: RewardsTransactionStatusEnum.COMPLETED,
      });

      await EarnedRewardsService.updateCoinRedemption({
        customerId: rewardTransaction.customerId,
        rewardsTransactionId: rewardTransaction.id,
      });
    } catch (error) {
      throw error;
    }
  }

  public async refundRewardPurchaseTransaction(rewardTransactionId: number): Promise<void> {
    try {
      const rewardTransaction = await RewardsTransaction.findOneBy({ id: rewardTransactionId, isDeleted: false });

      if (!rewardTransaction) {
        return;
      }

      const rewardTransactionBreakups = await RewardsTransactionBreakup.findManyBy({
        rewardsTransactionId: rewardTransaction.id,
        isDeleted: false,
      });

      for (const transactionBreakup of rewardTransactionBreakups) {
        const refundableCoinsInBreakup = transactionBreakup.coins - (transactionBreakup.refundedCoins ?? 0);
        if (refundableCoinsInBreakup <= 0) {
          continue;
        }

        const rewardsSummaryResponse = await RewardsSummary.findOneBy({
          id: transactionBreakup.rewardsSummaryId,
        });

        if (!rewardsSummaryResponse) {
          continue;
        }

        const newHold = Math.max(0, (rewardsSummaryResponse.hold ?? 0) - refundableCoinsInBreakup);

        await RewardsSummaryService.updateRewardsSummary(rewardsSummaryResponse, { hold: newHold });

        transactionBreakup.refundedCoins = (transactionBreakup.refundedCoins ?? 0) + refundableCoinsInBreakup;
        await transactionBreakup.save();
      }

      const customerReward = await CustomerReward.findOneBy({ rewardTransactionId });

      if (customerReward) {
        const rewardsTransaction = await RewardsTransaction.validateUpdate(rewardTransaction.id, {
          status: RewardsTransactionStatusEnum.REFUND_SUCCESS,
          isCoinsRefunded: true,
        });

        await CustomerReward.updateOneBy(
          { rewardTransactionId },
          {
            status: RewardsStatusEnum.REFUND_SUCCESS,
          },
        );

        if (rewardsTransaction) {
          await this.updateBalanceBeforeAndAfterValue(rewardsTransaction);
        }
      }
    } catch (error) {
      throw error;
    }
  }

  public async updateRewardRefundStatusToSuccess(transactionId: number): Promise<{ refundSuccessDate?: DateTime }> {
    const rewardTransaction = await RewardsTransaction.findOneBy({ transactionId, isDeleted: false });
    if (rewardTransaction && rewardTransaction.status === RewardsTransactionStatusEnum.REFUND_INITIATED) {
      await this.refundRewardPurchaseTransaction(rewardTransaction.id);
      return { refundSuccessDate: DateTime.now() };
    }
    return {};
  }

  public async cancelRewardTransaction(
    transactionId: number,
    isReprocess?: RewardsTransactionStatusEnum,
  ): Promise<void> {
    try {
      const rewardTransaction = await RewardsTransaction.findOneBy({ transactionId, isDeleted: false });

      if (!rewardTransaction) {
        return;
      }

      if (rewardTransaction?.status === RewardsTransactionStatusEnum.FAILED && !isReprocess) {
        return;
      }

      const rewardTransactionBreakups = await RewardsTransactionBreakup.findManyBy({
        rewardsTransactionId: rewardTransaction.id,
        isDeleted: false,
      });

      for (const transactionBreakup of rewardTransactionBreakups) {
        const rewardsSummaryResponse = await RewardsSummary.findOneBy({
          id: transactionBreakup.rewardsSummaryId,
        });

        if (!rewardsSummaryResponse) {
          continue;
        }

        let newHold = (rewardsSummaryResponse.hold || 0) - transactionBreakup.coins;
        if (newHold < 0) {
          newHold = 0;
        }
        await RewardsSummaryService.updateRewardsSummary(rewardsSummaryResponse, { hold: newHold });
      }

      const rewardsTransaction = await RewardsTransaction.validateUpdate(rewardTransaction.id, {
        status: RewardsTransactionStatusEnum.FAILED,
        isCoinsRefunded: true,
      });
      if (rewardsTransaction) {
        await this.updateBalanceBeforeAndAfterValue(rewardsTransaction);
      }
    } catch (error) {
      throw error;
    }
  }
  */

  public async updateBalanceBeforeAndAfterValue(rewardsTransaction: RewardsTransaction): Promise<void> {
    if (![RewardsTransactionStatusEnum.REFUND_INITIATED].includes(rewardsTransaction.status)) {
      const { balanceBefore, balanceAfter } = await this.getBalanceBeforeAndAfterValue(rewardsTransaction);
      rewardsTransaction.balanceBefore = balanceBefore;
      rewardsTransaction.balanceAfter = balanceAfter;
      await rewardsTransaction.save();
    }
  }

  public async getBalanceBeforeAndAfterValue(
    rewardsTransaction: RewardsTransaction,
  ): Promise<{ balanceBefore: number; balanceAfter: number }> {
    const {
      customerId,
      coins: transactionCoins,
      type,
      status,
      createdAt: transactionCreatedAt,
      refundedCoins,
    } = rewardsTransaction;
    const [{ count: isBackdatedTransaction }] = await RewardsTransaction.query()
      .pojo<CountType>()
      .count('*')
      .where({ customerId, isDeleted: false })
      .andWhere('created_at', '>', transactionCreatedAt.toJSDate());

    if (isBackdatedTransaction) {
      return this.recalculateBalance({
        customerId,
        type,
        status,
        transactionCreatedAt,
        transactionCoins,
        refundedCoins: refundedCoins || 0,
      });
    }

    let balanceBefore = rewardsTransaction.balanceBefore ?? 0;
    let balanceAfter = rewardsTransaction.balanceBefore ?? 0;

    const activeStatuses = [
      RewardsTransactionStatusEnum.IN_PROGRESS,
      RewardsTransactionStatusEnum.PAYMENT_SUCCESS,
      RewardsTransactionStatusEnum.COMPLETED,
      RewardsTransactionStatusEnum.PARTIALLY_REFUNDED,
      RewardsTransactionStatusEnum.FULLY_REFUNDED,
    ];

    if (activeStatuses.includes(status) || (status === RewardsTransactionStatusEnum.COMPLETED && !balanceBefore)) {
      const { coins, promoCoins } = await RewardsService.getCustomerRewardsBalance(customerId);
      const rewardsCoins = coins + promoCoins;
      if (rewardsCoins) {
        balanceBefore = rewardsCoins;
        balanceAfter = rewardsCoins;
        if (type === RewardsTransactionTypeEnum.CREDIT) {
          balanceBefore = balanceAfter - transactionCoins;
        } else {
          // For DEBIT: coins spent minus coins refunded
          balanceBefore = balanceAfter + transactionCoins - (refundedCoins || 0);
        }
      }
    }

    return {
      balanceBefore,
      balanceAfter,
    };
  }

  public async recalculateBalance({
    customerId,
    type,
    status,
    transactionCreatedAt,
    transactionCoins,
    refundedCoins,
  }: {
    customerId: number;
    type: RewardsTransactionTypeEnum;
    status: RewardsTransactionStatusEnum;
    transactionCreatedAt: DateTime;
    transactionCoins: number;
    refundedCoins: number;
  }): Promise<{ balanceBefore: number; balanceAfter: number }> {
    const previousTransaction = await RewardsTransaction.query()
      .where({ customerId, isDeleted: false })
      .andWhere('created_at', '<', transactionCreatedAt.toJSDate())
      .orderBy('created_at', 'desc')
      .first();

    const balanceBefore = previousTransaction ? previousTransaction.balanceAfter : 0;
    let balanceAfter = balanceBefore;

    const activeStatuses = [
      RewardsTransactionStatusEnum.COMPLETED,
      RewardsTransactionStatusEnum.IN_PROGRESS,
      RewardsTransactionStatusEnum.PAYMENT_SUCCESS,
      RewardsTransactionStatusEnum.PARTIALLY_REFUNDED,
      RewardsTransactionStatusEnum.FULLY_REFUNDED,
    ];

    if (activeStatuses.includes(status)) {
      if (type === RewardsTransactionTypeEnum.CREDIT) {
        balanceAfter = balanceBefore + transactionCoins;
      } else {
        // For DEBIT: coins spent minus coins refunded
        balanceAfter = balanceBefore - transactionCoins + (refundedCoins || 0);
      }
    }

    const laterTransactions = await RewardsTransaction.query()
      .where({ customerId, isDeleted: false })
      .andWhere('created_at', '>', transactionCreatedAt.toJSDate())
      .orderBy('created_at', 'asc');

    let currentBalance = balanceAfter;

    for (const transaction of laterTransactions) {
      transaction.balanceBefore = currentBalance;
      transaction.balanceAfter = currentBalance;

      const txActiveStatuses = [
        RewardsTransactionStatusEnum.COMPLETED,
        RewardsTransactionStatusEnum.IN_PROGRESS,
        RewardsTransactionStatusEnum.PAYMENT_SUCCESS,
        RewardsTransactionStatusEnum.PARTIALLY_REFUNDED,
        RewardsTransactionStatusEnum.FULLY_REFUNDED,
      ];

      if (txActiveStatuses.includes(transaction.status)) {
        if (transaction.type === RewardsTransactionTypeEnum.CREDIT) {
          transaction.balanceAfter = currentBalance + transaction.coins;
        } else {
          // For DEBIT: coins spent minus coins refunded
          transaction.balanceAfter = currentBalance - transaction.coins + (transaction.refundedCoins || 0);
        }
      }

      currentBalance = transaction.balanceAfter;
      await transaction.save();
    }

    return { balanceBefore, balanceAfter };
  }

  // Migrated to novio-reward-service (RewardsTransactionService.creditNovioCoinsForOliveUpiTransaction
  // there). Callers now forward via RewardServiceUpiEarnForwardProducer instead.
  // Kept here, commented out, until the cutover is confirmed stable — not deleted yet.
  // public async creditNovioCoinsForOliveUpiTransaction({
  //   customerId,
  //   novioCoins,
  //   userType,
  //   upiTransactionId,
  //   transactionPurpose,
  //   coinsLimit,
  // }: {
  //   customerId: number;
  //   novioCoins: number;
  //   userType: OliveUserTransactionType;
  //   upiTransactionId: string;
  //   transactionPurpose: RewardsTransactionPurposeEnum;
  //   coinsLimit: number;
  // }): Promise<void> {
  //   const date = DateTime.now().setZone('Asia/Kolkata');
  //   const startOfDay = date.startOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
  //   const endOfDay = date.endOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
  //
  //   if (novioCoins > 0) {
  //     if (userType !== OliveUserTransactionType.CO_BRAND_P2M) {
  //       const previousTotalCreditCoins = await RewardsTransaction.query()
  //         .where({
  //           customerId,
  //           type: RewardsTransactionTypeEnum.CREDIT,
  //           isDeleted: false,
  //         })
  //         .andWhere('status', RewardsTransactionStatusEnum.COMPLETED)
  //         .if(userType === OliveUserTransactionType.P2M, (ifQuery) => {
  //           ifQuery.andWhere(RewardsTransaction.queryColumn('purpose'), RewardsTransactionPurposeEnum.UPI_P2M_EARNED);
  //         })
  //         .if(userType === OliveUserTransactionType.P2P, (ifQuery) => {
  //           ifQuery.andWhere(RewardsTransaction.queryColumn('purpose'), RewardsTransactionPurposeEnum.UPI_P2P_EARNED);
  //         })
  //         .andWhereBetween(RewardsTransaction.queryColumn('createdAt'), [startOfDay, endOfDay])
  //         .sum('coins as totalCoins')
  //         .pojo<{ totalCoins: number }>()
  //         .first();
  //
  //       if (previousTotalCreditCoins && previousTotalCreditCoins.totalCoins) {
  //         const maxCoinsLimit = coinsLimit;
  //         const remainingCoins = maxCoinsLimit - previousTotalCreditCoins.totalCoins;
  //         novioCoins = Math.min(novioCoins, remainingCoins);
  //       }
  //     }
  //     if (novioCoins <= 0) {
  //       return;
  //     }
  //     const existingTransaction = await RewardsTransaction.findOneBy({
  //       customerId,
  //       upiTransactionId,
  //       type: RewardsTransactionTypeEnum.CREDIT,
  //       isDeleted: false,
  //     });
  //
  //     if (existingTransaction) {
  //       return;
  //     }
  //     await this.creditRewardsTransaction({
  //       payload: {
  //         customerId,
  //         coins: novioCoins,
  //         type: RewardsTransactionTypeEnum.CREDIT,
  //         purpose: transactionPurpose,
  //         source: RewardsSourceEnum.UPI,
  //         upiTransactionId,
  //         meta: {
  //           upiTransactionId,
  //           upiTransactionAmount: novioCoins,
  //         },
  //       },
  //     });
  //   }
  // }
}

export default new RewardsTransactionService();
