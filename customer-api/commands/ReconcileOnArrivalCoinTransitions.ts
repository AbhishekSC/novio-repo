import { BaseCommand } from '@adonisjs/core/build/standalone';
import { DateTime } from 'luxon';
import { BookingTransactionStatusEnum } from 'App/Models/BookingTransaction';
import RewardServiceBurnClient from 'App/Services/RewardServiceBurnClient';
import RewardServiceReadClient from 'App/Services/RewardServiceReadClient';

// Durable backstop for the hold->spent / cancel / complete calls that
// PaymentCallbackService.ts now makes to reward-service AFTER committing the
// booking's own local status — if that call fails (network blip,
// reward-service briefly down), the booking's local status is already
// correct, but reward-service's side may still be stuck mid-transition.
// Every one of these calls is idempotent on reward-service's side (a no-op
// once already in the target state), so blindly retrying every recently
// updated booking in each bucket is always safe, never double-applies.
export default class ReconcileOnArrivalCoinTransitions extends BaseCommand {
  public static commandName = 'onarrival:reconcile-coin-transitions';
  public static description =
    'Retries reward-service hold-conversion/cancel/complete calls for recently updated OnArrival bookings';

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  public async run(): Promise<void> {
    const since = DateTime.now().minus({ hours: 24 });
    let succeeded = 0;
    let failed = 0;

    const buckets: Array<{
      status: BookingTransactionStatusEnum;
      label: string;
      call: (rewardsTransactionId: number) => Promise<void>;
    }> = [
      {
        status: BookingTransactionStatusEnum.PAYMENT_SUCCESS,
        label: 'convert-hold-to-spent',
        call: (id) => RewardServiceBurnClient.convertHoldToSpent(id),
      },
      {
        status: BookingTransactionStatusEnum.SUCCESS,
        label: 'complete',
        call: (id) => RewardServiceBurnClient.complete(id),
      },
      {
        status: BookingTransactionStatusEnum.FAILED,
        label: 'cancel',
        call: (id) => RewardServiceBurnClient.cancel(id),
      },
      {
        status: BookingTransactionStatusEnum.CANCELLED,
        label: 'cancel',
        call: (id) => RewardServiceBurnClient.cancel(id),
      },
      {
        status: BookingTransactionStatusEnum.REFUND_INITIATED,
        label: 'cancel',
        call: (id) => RewardServiceBurnClient.cancel(id),
      },
    ];

    for (const bucket of buckets) {
      // BookingTransaction now lives in reward-service — bridge instead of a
      // local query that always found 0 rows post-migration, leaving this
      // reconciliation backstop permanently idle.
      const bookings = await RewardServiceReadClient.getBookingsForReconciliation(
        bucket.status,
        since.toISO() as string,
      );

      for (const booking of bookings) {
        try {
          await bucket.call(booking.rewardsTransactionId);
          succeeded++;
        } catch (error) {
          failed++;
          this.logger.error(
            `[${bucket.label}] booking ${booking.id} (rewardsTransactionId=${booking.rewardsTransactionId}): ${
              error instanceof Error ? error.message : String(error)
            }`,
          );
        }
      }
    }

    this.logger.success(`Reconciliation sweep complete: ${succeeded} succeeded, ${failed} failed.`);
    if (failed > 0) {
      this.exitCode = 1;
    }
  }
}
