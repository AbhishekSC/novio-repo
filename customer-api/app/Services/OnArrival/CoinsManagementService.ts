import Database, { TransactionClientContract } from '@ioc:Adonis/Lucid/Database';
import BookingTransaction, { CoinsEarnedStatusEnum, BookingTransactionStatusEnum } from 'App/Models/BookingTransaction';
import NotFoundException from 'App/Exceptions/NotFoundException';
import { RewardsTransactionTypeEnum, RewardsTransactionPurposeEnum, RewardsSourceEnum } from 'Contracts/enums/Rewards';
import { DateTime } from 'luxon';
import BookingTimelineService from './BookingTimelineService';
import { BookingTimelineEventTypeEnum, BookingTimelineEventSourceEnum } from 'Contracts/enums/OnArrival';
import EarnedRewardsQueueLog from 'App/Models/EarnedRewardsQueueLog';
import RewardServiceBurnClient from '../RewardServiceBurnClient';
import RewardServiceEarnCreditProducer from 'App/Kafka/Producers/RewardServiceEarnCreditProducer';

class CoinsManagementService {
  // Coin-ledger partial/full refund of already-SPENT coins has migrated to
  // novio-reward-service (RewardServiceBurnClient.refundSpent()). Unlike
  // convertHoldToSpent/releaseHoldCoins/completeBookingTransaction, this is
  // called directly (no trx param anymore) — callers that used to share a
  // local trx with this must now commit their own local work first, then
  // call this after, same shape as Phase 1. Pass refundReference whenever
  // the caller has one (it always should) — reward-service dedupes against
  // it, so a retried call for the SAME refund request is a safe no-op
  // instead of double-refunding; blind retries without one are NOT safe.
  public async refundSpentCoins(
    rewardsTransactionId: number,
    coinsToRefund: number,
    options?: {
      totalRefundAmount?: number; // Total cash + coin value being refunded in this request
      totalAlreadyRefunded?: number; // Total already refunded (previous refunds)
      originalAmount?: number; // Original booking baseAmount
      refundReference?: string;
    },
  ): Promise<void> {
    await RewardServiceBurnClient.refundSpent(rewardsTransactionId, coinsToRefund, options);
  }

  /**
   * Clawback credited coins when a partial refund occurs after coins were already credited
   * This deducts coins from the customer's balance by creating a negative adjustment
   */
  // Coin-ledger clawback has migrated to novio-reward-service
  // (RewardServiceBurnClient.clawback()) — its one real caller
  // (BookingRefundService.ts) never passed a trx, so this is a clean
  // reroute with no shared-transaction restructuring needed.
  public async clawbackCreditedCoins(
    rewardsTransactionId: number,
    coinsToClawback: number,
    reason: string,
  ): Promise<void> {
    if (coinsToClawback <= 0) {
      return;
    }
    await RewardServiceBurnClient.clawback(rewardsTransactionId, coinsToClawback, reason);
  }

  public async creditEarnedCoins(
    bookingTransactionId: number,
    trx?: TransactionClientContract,
  ): Promise<{ coinsEarned: number; rewardsTransactionId: number }> {
    const isTransaction = !!trx;
    trx = trx ?? (await Database.transaction());

    try {
      const bookingTransaction = await BookingTransaction.query()
        .where('id', bookingTransactionId)
        .useTransaction(trx)
        .forUpdate()
        .first();

      if (!bookingTransaction) {
        throw new NotFoundException(`BookingTransaction not found: ${bookingTransactionId}`);
      }

      if (bookingTransaction.coinsEarnedStatus !== CoinsEarnedStatusEnum.PENDING) {
        if (!isTransaction) {
          await trx.commit();
        }
        return { coinsEarned: 0, rewardsTransactionId: 0 };
      }

      if (![BookingTransactionStatusEnum.SUCCESS].includes(bookingTransaction.transactionStatus)) {
        bookingTransaction.coinsEarnedStatus = CoinsEarnedStatusEnum.INELIGIBLE;
        await bookingTransaction.useTransaction(trx).save();
        if (!isTransaction) {
          await trx.commit();
        }
        return { coinsEarned: 0, rewardsTransactionId: 0 };
      }

      const meta = bookingTransaction.getMeta();

      const percentagePerBooking = meta?.selectedCampaigns?.earnCampaign?.percentagePerBooking;

      if (!percentagePerBooking) {
        bookingTransaction.coinsEarnedStatus = CoinsEarnedStatusEnum.INELIGIBLE;
        bookingTransaction.coinsEarned = 0;
        await bookingTransaction.useTransaction(trx).save();
        if (!isTransaction) {
          await trx.commit();
        }
        return { coinsEarned: 0, rewardsTransactionId: 0 };
      }

      const earnedCoins = bookingTransaction.coinsEarned;

      if (earnedCoins <= 0) {
        bookingTransaction.coinsEarnedStatus = CoinsEarnedStatusEnum.CREDITED;
        bookingTransaction.coinsEarned = 0;
        await bookingTransaction.useTransaction(trx).save();
        if (!isTransaction) {
          await trx.commit();
        }
        return { coinsEarned: 0, rewardsTransactionId: 0 };
      }

      // Coin-ledger crediting has migrated to novio-reward-service's
      // EARN_CREDIT pipeline (same dedup+ack mechanism as IOB's
      // BANKING_CREDIT_CARD_REWARDS, proven end-to-end). This only forwards
      // the credit and marks the booking AWAITING_REWARD_SERVICE_ACK; the
      // real CREDITED transition (and the COINS_CREDITED timeline event)
      // happens in EarnAckConsumerHandler once the real outcome comes back —
      // a successful publish here only means reward-service received it, not
      // that it credited it.
      const sourceReference = `flight-${bookingTransactionId}`;
      const earnedDate = new Date();
      const queueLog = await EarnedRewardsQueueLog.validateCreate({
        customerId: bookingTransaction.customerId,
        source: RewardsSourceEnum.FLIGHTS,
        sourceRewardsQueueLogId: bookingTransactionId,
        payload: {
          remark: `Coin back for flight booking #${bookingTransaction.onArrivalOrderId}`,
        },
        rewardsEarnedDate: earnedDate,
        retryCount: 0,
      });

      try {
        await RewardServiceEarnCreditProducer.send({
          customerId: bookingTransaction.customerId,
          source: RewardsSourceEnum.FLIGHTS,
          coins: earnedCoins,
          type: RewardsTransactionTypeEnum.CREDIT,
          purpose: RewardsTransactionPurposeEnum.FLIGHT_EARNED,
          earnedDate: earnedDate.toISOString(),
          sourceReference,
          earnedRewardsQueueLogId: queueLog.id,
        });
      } catch (error) {
        Object.assign(queueLog, {
          error: true,
          errorAt: DateTime.local(),
          errorDetails: { error: error instanceof Error ? error.message : String(error) },
        });
        await queueLog.save();
        throw error;
      }

      bookingTransaction.coinsEarnedStatus = CoinsEarnedStatusEnum.AWAITING_REWARD_SERVICE_ACK;
      bookingTransaction.coinsEarned = earnedCoins;
      await bookingTransaction.useTransaction(trx).save();

      if (!isTransaction) {
        await trx.commit();
      }

      return { coinsEarned: 0, rewardsTransactionId: 0 };
    } catch (error) {
      if (!isTransaction) {
        await trx.rollback();
      }
      throw error;
    }
  }

  public async markCoinbackIneligible(
    bookingTransactionId: number,
    reason: string,
    trx?: TransactionClientContract,
  ): Promise<void> {
    let query = BookingTransaction.query().where('id', bookingTransactionId);
    if (trx) {
      query = query.useTransaction(trx);
    }
    const bookingTransaction = await query.first();

    if (!bookingTransaction) {
      return;
    }

    if (bookingTransaction.coinsEarnedStatus === CoinsEarnedStatusEnum.PENDING) {
      const previousCoinsEarnedStatus = bookingTransaction.coinsEarnedStatus;
      const meta = bookingTransaction.getMeta();
      bookingTransaction.coinsEarnedStatus = CoinsEarnedStatusEnum.INELIGIBLE;
      bookingTransaction.meta = {
        ...meta,
        coinbackIneligibleReason: reason,
      };
      if (trx) {
        await bookingTransaction.useTransaction(trx).save();
      } else {
        await bookingTransaction.save();
      }

      // Record COINS_MARKED_INELIGIBLE timeline event
      await BookingTimelineService.recordEvent({
        bookingTransactionId: bookingTransaction.id,
        customerId: bookingTransaction.customerId,
        eventType: BookingTimelineEventTypeEnum.COINS_MARKED_INELIGIBLE,
        status: bookingTransaction.transactionStatus,
        bookingStatus: bookingTransaction.bookingStatus,
        meta: {
          eventSource: trx ? BookingTimelineEventSourceEnum.REFUND : BookingTimelineEventSourceEnum.CRON,
          coinsEarnedStatus: CoinsEarnedStatusEnum.INELIGIBLE,
          previousCoinsEarnedStatus,
          eventData: {
            coins: {
              ineligibilityReason: reason,
            },
          },
          remarks: `Coinback marked ineligible: ${reason}`,
          processedBy: 'SYSTEM',
        },
        trx,
      });
    }
  }
}

export default new CoinsManagementService();
