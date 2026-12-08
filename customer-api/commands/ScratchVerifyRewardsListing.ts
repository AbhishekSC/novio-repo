import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import RewardsService from 'App/Services/RewardsService';
import Mobile from 'App/Models/Mobile';

// One-off verification: calls the real customer-facing rewards-listing
// delegate directly (bypassing HTTP/JWT) to confirm the reward-service
// catalog-listing composition migration flows through correctly end to end.
export default class ScratchVerifyRewardsListing extends BaseCommand {
  public static commandName = 'scratch:verify-rewards-listing';

  public static description = 'Call RewardsService.getAllRewardsV2 directly for a known mobile id';

  @flags.string({ description: 'Mobile row id' })
  public mobileId: string;

  public static settings = { loadApp: true, stayAlive: false };

  public async run(): Promise<void> {
    const mobile = await Mobile.findOrFail(this.mobileId ?? '1773148767391630');
    const result = await RewardsService.getAllRewardsV2({
      mobile,
      page: 1,
      limit: 3,
      appVersion: '2.0.0',
    });
    this.logger.info(`total=${result.meta.total}, rows=${result.data.length}, banners=${result.banners.length}`);
    this.logger.info(`coinSummary=${JSON.stringify(result.coinSummary)}`);
    this.logger.info(`first voucher=${JSON.stringify(result.data[0])}`);
    process.exit(0);
  }
}
