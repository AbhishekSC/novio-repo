import { BaseCommand, Kernel } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';

// RETIRED — BookingTransaction (and its refundDetails) now live in
// novio-reward-service, so this command's query always found 0 rows (every
// stuck cash refund has gone unretried since migration — see
// novio-reward-service's commands/onarrival_refund_retry.ts, which reuses
// this same Payment-domain queueing via NovioApiClient.queuePaymentRefund ->
// customer-api's /reward-service/v1/payment/refund-request). Kept as a no-op
// stub (not deleted) so an external cron/k8s CronJob still pointed at this
// command name fails loudly instead of silently doing nothing — whoever owns
// that schedule must repoint it at `node ace on-arrival:refund-retry` in
// novio-reward-service instead.
export default class OnArrivalRefundRetry extends BaseCommand {
  public static commandName = 'on-arrival:refund-retry';

  public static description =
    'RETIRED — moved to novio-reward-service (BookingTransaction lives there now). Repoint the scheduler.';

  public static settings = {
    loadApp: false,
    stayAlive: false,
  };

  constructor(application: ApplicationContract, kernel: Kernel) {
    super(application, kernel);
  }

  public async run(): Promise<void> {
    this.logger.error(
      'This command has moved to novio-reward-service — run `node ace on-arrival:refund-retry` there instead. Repoint the external scheduler.',
    );
    process.exitCode = 1;
  }
}
