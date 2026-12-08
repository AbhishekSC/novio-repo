import { type TransactionClientContract } from '@adonisjs/lucid/types/database';
import BookingTransaction from '#models/booking_transaction';
import { CoinsEarnedStatusEnum, BookingTimelineEventTypeEnum, BookingTimelineEventSourceEnum } from '#contracts/enums/on_arrival';
import BookingTimelineService from '#services/booking_timeline_service';
import RewardsBurnTransactionService from '#services/rewards_burn_transaction_service';

// Faithful port of customer-api's app/Services/OnArrival/CoinsManagementService.ts.
// refundSpentCoins/clawbackCreditedCoins were HTTP bridge calls (RewardServiceBurnClient)
// from customer-api into this service — now that the booking orchestration lives here
// too, they're direct local calls to the same underlying ledger methods.
// creditEarnedCoins (the EARN_CREDIT Kafka pipeline for post-SUCCESS coin crediting)
// is deliberately NOT ported in this pass — still customer-api-owned pending further work.
class BookingCoinsManagementService {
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
    await RewardsBurnTransactionService.refundSpentCoins(rewardsTransactionId, coinsToRefund, options);
  }

  public async clawbackCreditedCoins(
    rewardsTransactionId: number,
    coinsToClawback: number,
    reason: string,
  ): Promise<void> {
    if (coinsToClawback <= 0) {
      return;
    }
    await RewardsBurnTransactionService.clawbackCoins(rewardsTransactionId, coinsToClawback, reason);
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
        bookingTransaction.useTransaction(trx);
      }
      await bookingTransaction.save();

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

export default new BookingCoinsManagementService();
