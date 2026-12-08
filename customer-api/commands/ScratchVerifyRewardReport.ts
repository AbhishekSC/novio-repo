import { BaseCommand } from '@adonisjs/core/build/standalone';
import AdminReportDownloadQueue from 'App/Queues/AdminReportDownloadQueue';

// One-off verification: generates the real Customer Rewards Report CSV
// directly to confirm the reward-service migration produces real rows
// (not silently zero) for a known customer with real reward-service data.
export default class ScratchVerifyRewardReport extends BaseCommand {
  public static commandName = 'scratch:verify-reward-report';

  public static description = 'Generate the real customer reward report and print the resulting CSV link';

  public static settings = { loadApp: true, stayAlive: false };

  public async run(): Promise<void> {
    const fileUrl = await AdminReportDownloadQueue.generateCustomerRewardReport({
      fromDate: '2026-01-01 00:00:00',
      toDate: '2026-12-31 23:59:59',
      customerCode: 'ABCD596133',
    });
    this.logger.info(`Report generated: ${fileUrl}`);
    process.exit(0);
  }
}
