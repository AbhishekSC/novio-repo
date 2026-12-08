import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import RewardsService from 'App/Services/RewardsService';
import Mobile from 'App/Models/Mobile';
import { RewardsTransactionHistoryStatusFilterEnum } from 'Contracts/enums/Vouchers';

// One-off verification: calls the real customer-facing merge logic
// (RewardsService.getRewardsTransactionHistory) directly, bypassing HTTP/JWT,
// to confirm the reward-service field-hydration fix actually flows through
// correctly end to end.
export default class ScratchVerifyMergedHistory extends BaseCommand {
  public static commandName = 'scratch:verify-merged-history';

  public static description = 'Call RewardsService.getRewardsTransactionHistory directly for a known mobile id';

  @flags.string({ description: 'Mobile row id' })
  public mobileId: string;

  public static settings = { loadApp: true, stayAlive: false };

  public async run(): Promise<void> {
    const mobile = await Mobile.findOrFail(this.mobileId ?? '1773148767391630');
    const result = await RewardsService.getRewardsTransactionHistory(
      mobile,
      1,
      20,
      RewardsTransactionHistoryStatusFilterEnum.IN_PROGRESS,
    );
    this.logger.info(`total=${result.total}, rows=${result.all().length}`);
    for (const row of result.all()) {
      this.logger.info(
        `id=${row.id} legacyId=${(row as any).legacyId ?? 'n/a'} orderId=${row.orderId} voucherId=${row.voucherId} coins=${row.coins} status=${row.status} createdAt=${row.createdAt} title=${row.title}`,
      );
    }
    process.exit(0);
  }
}
