import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import AdminRewardsService from 'App/Services/AdminRewardsService';

// One-off verification: calls the real admin "Rewards Coins" delegate
// directly to confirm the reward-service migration flows through correctly.
export default class ScratchVerifyAdminCoins extends BaseCommand {
  public static commandName = 'scratch:verify-admin-coins';

  public static description = 'Call AdminRewardsService.getRewardsCoins directly for a known customerId';

  @flags.string({ description: 'Customer id' })
  public customerId: string;

  public static settings = { loadApp: true, stayAlive: false };

  public async run(): Promise<void> {
    const result = await AdminRewardsService.getRewardsCoins(Number(this.customerId ?? '1773148767379741'));
    this.logger.info(JSON.stringify(result));
    process.exit(0);
  }
}
