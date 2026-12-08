import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import CustomerWalletService from 'App/Services/CustomerWalletService';
import Mobile from 'App/Models/Mobile';

// One-off verification: calls the real customer-facing wallet-details
// delegate directly (bypassing HTTP/JWT) to confirm the reward-service
// wallet-details composition migration flows through correctly end to end,
// including the local analytics/dedupe piece that stayed in novio-api.
export default class ScratchVerifyWalletDetails extends BaseCommand {
  public static commandName = 'scratch:verify-wallet-details';

  public static description = 'Call CustomerWalletService.getCustomerWalletDetails directly for a known mobile id';

  @flags.string({ description: 'Mobile row id' })
  public mobileId: string;

  public static settings = { loadApp: true, stayAlive: false };

  public async run(): Promise<void> {
    const mobile = await Mobile.findOrFail(this.mobileId ?? '1773148767391630');
    const result = await CustomerWalletService.getCustomerWalletDetails(mobile, '2.0.0');
    this.logger.info(JSON.stringify(result, null, 2));
    process.exit(0);
  }
}
