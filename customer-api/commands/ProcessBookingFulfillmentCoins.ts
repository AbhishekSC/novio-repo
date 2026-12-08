import { BaseCommand, Kernel } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';

// RETIRED — BookingTransaction now lives in novio-reward-service, so this
// command's query always found 0 rows (every flight-booking coinback credit
// has been silently skipped since migration until the equivalent command was
// ported there — see novio-reward-service's commands/process_booking_fulfillment_coins.ts).
// Kept as a no-op stub (not deleted) so an external cron/k8s CronJob still
// pointed at this command name fails loudly instead of silently doing
// nothing — whoever owns that schedule must repoint it at
// `node ace onarrival:process-fulfillment-coins` in novio-reward-service instead.
export default class ProcessBookingFulfillmentCoins extends BaseCommand {
  public static commandName = 'onarrival:process-fulfillment-coins';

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
      'This command has moved to novio-reward-service — run `node ace onarrival:process-fulfillment-coins` there instead. Repoint the external scheduler.',
    );
    process.exitCode = 1;
  }
}
