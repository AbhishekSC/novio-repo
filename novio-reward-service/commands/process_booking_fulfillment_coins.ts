import { BaseCommand } from '@adonisjs/core/ace';

// Faithful port of customer-api's commands/ProcessBookingFulfillmentCoins.ts +
// CoinsManagementService.creditEarnedCoins — BookingTransaction now lives
// here, so a local query there always found 0 rows (no flight-booking
// coinback has been credited for any post-migration booking since the table
// moved). Simplified vs. the original in one real way: the original had to
// forward the credit over Kafka (EARN_CREDIT topic) to reward-service and
// wait for an async ack back (EarnAckConsumerHandler) because crediting and
// the booking row lived in different services. Both now live in the SAME
// service, so this credits directly via RewardsTransactionService —
// same pattern already established in booking_payment_callback_service.ts's
// own header comment ("no outbox/Kafka hop needed for a call that no longer
// leaves the process"). customer-api's EARN_CREDIT/EARN_ACK round trip for
// FLIGHTS is left in place (harmless, just no longer the path this cron uses).
export default class ProcessBookingFulfillmentCoins extends BaseCommand {
  static commandName = 'onarrival:process-fulfillment-coins';

  static description = 'Credit coinback to customers for fulfilled flight bookings';

  static options = { startApp: true };

  async run(): Promise<void> {
    const { default: db } = await import('@adonisjs/lucid/services/db');
    const { default: BookingTransaction } = await import('#models/booking_transaction');
    const {
      BookingTransactionStatusEnum,
      BookingStatusEnum,
      CoinsEarnedStatusEnum,
      BookingTimelineEventTypeEnum,
      BookingTimelineEventSourceEnum,
    } = await import('#contracts/enums/on_arrival');
    const { RewardsSourceEnum, RewardsTransactionTypeEnum, RewardsTransactionPurposeEnum } =
      await import('#contracts/enums/rewards');
    const { default: RewardsTransactionService } = await import('#services/rewards_transaction_service');
    const { default: BookingTimelineService } = await import('#services/booking_timeline_service');
    const { DateTime } = await import('luxon');

    this.logger.info('Processing fulfillment coinback credits...');

    const today = DateTime.now().startOf('day');
    const batchSize = 100;

    const eligibleStatuses = [
      BookingTransactionStatusEnum.SUCCESS,
      BookingTransactionStatusEnum.REFUND_INITIATED,
      BookingTransactionStatusEnum.REFUNDED,
    ];

    let successCount = 0;
    let errorCount = 0;
    let totalCoinsCredited = 0;

    while (true) {
      const bookings = await BookingTransaction.query()
        .where('coinsEarnedStatus', CoinsEarnedStatusEnum.PENDING)
        .whereIn('transactionStatus', eligibleStatuses)
        .andWhere('bookingStatus', BookingStatusEnum.CONFIRMED)
        .andWhere('fulfillmentDate', '<=', today.toSQLDate()!)
        .whereNotNull('fulfillmentDate')
        .orderBy('id', 'asc')
        .limit(batchSize);

      if (bookings.length === 0) {
        break;
      }

      for (const booking of bookings) {
        const trx = await db.transaction();
        try {
          const locked = await BookingTransaction.query({ client: trx }).where('id', booking.id).forUpdate().first();
          if (!locked || locked.coinsEarnedStatus !== CoinsEarnedStatusEnum.PENDING) {
            await trx.commit();
            continue;
          }

          if (locked.transactionStatus !== BookingTransactionStatusEnum.SUCCESS) {
            locked.coinsEarnedStatus = CoinsEarnedStatusEnum.INELIGIBLE;
            locked.useTransaction(trx);
            await locked.save();
            await trx.commit();
            continue;
          }

          const meta = locked.getMeta();
          const percentagePerBooking = meta?.selectedCampaigns?.earnCampaign?.percentagePerBooking;

          if (!percentagePerBooking) {
            locked.coinsEarnedStatus = CoinsEarnedStatusEnum.INELIGIBLE;
            locked.coinsEarned = 0;
            locked.useTransaction(trx);
            await locked.save();
            await trx.commit();
            continue;
          }

          const earnedCoins = locked.coinsEarned;

          if (earnedCoins <= 0) {
            locked.coinsEarnedStatus = CoinsEarnedStatusEnum.CREDITED;
            locked.coinsEarned = 0;
            locked.useTransaction(trx);
            await locked.save();
            await trx.commit();
            continue;
          }

          await RewardsTransactionService.creditRewardsTransaction(
            {
              customerId: locked.customerId,
              source: RewardsSourceEnum.FLIGHTS,
              coins: earnedCoins,
              type: RewardsTransactionTypeEnum.CREDIT,
              purpose: RewardsTransactionPurposeEnum.FLIGHT_EARNED,
              earnedDate: new Date(),
            },
            trx,
          );

          locked.coinsEarnedStatus = CoinsEarnedStatusEnum.CREDITED;
          locked.coinsCreditedAt = DateTime.now();
          locked.useTransaction(trx);
          await locked.save();

          await BookingTimelineService.recordEvent({
            bookingTransactionId: locked.id,
            customerId: locked.customerId,
            eventType: BookingTimelineEventTypeEnum.COINS_CREDITED,
            status: locked.transactionStatus,
            bookingStatus: locked.bookingStatus,
            meta: {
              eventSource: BookingTimelineEventSourceEnum.CRON,
              coinsEarnedStatus: CoinsEarnedStatusEnum.CREDITED,
              eventData: { coins: { earnedCoins, creditedAt: locked.coinsCreditedAt?.toISO() } },
              processedBy: 'SYSTEM',
            },
            trx,
          });

          await trx.commit();
          successCount++;
          totalCoinsCredited += earnedCoins;
        } catch (error) {
          await trx.rollback();
          errorCount++;
          this.logger.error(`Booking ${booking.id}: ${error instanceof Error ? error.message : String(error)}`);
        }
      }
    }

    this.logger.success(
      `Completed: ${successCount} credits, ${totalCoinsCredited} coins${errorCount > 0 ? `, ${errorCount} errors` : ''}`,
    );
  }
}
