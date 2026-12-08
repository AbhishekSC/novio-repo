import { BaseCommand } from '@adonisjs/core/build/standalone';
import CustomerWalletService from 'App/Services/CustomerWalletService';

// One-off verification: calls the real discovery-user wallet-details
// delegate directly to confirm the reward-service migration works end to end.
export default class ScratchVerifyDiscoveryWallet extends BaseCommand {
  public static commandName = 'scratch:verify-discovery-wallet';

  public static description = 'Call CustomerWalletService.getDiscoveryUserWalletDetails directly';

  public static settings = { loadApp: true, stayAlive: false };

  public async run(): Promise<void> {
    const result = await CustomerWalletService.getDiscoveryUserWalletDetails('fake-token', '2.0.0');
    this.logger.info(`coins=${JSON.stringify(result.customerWallet)}`);
    this.logger.info(`haveNovioCard=${result.haveNovioCard}, filters=${result.filters.length}`);
    this.logger.info(`tierUpgradeBanner present=${!!result.tierUpgradeBanner}`);
    process.exit(0);
  }
}
