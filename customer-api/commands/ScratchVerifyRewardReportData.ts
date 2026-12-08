import { BaseCommand } from '@adonisjs/core/build/standalone';
import RewardServiceReadClient from 'App/Services/RewardServiceReadClient';
import Customer from 'App/Models/Customer';

// One-off verification: exercises exactly the new data path (customer
// resolution + reward-service call + merge) without touching S3/CSV, since
// S3 upload fails in this sandbox for unrelated credential reasons.
export default class ScratchVerifyRewardReportData extends BaseCommand {
  public static commandName = 'scratch:verify-reward-report-data';

  public static description = 'Exercise the reward-service report data path directly, no S3/CSV';

  public static settings = { loadApp: true, stayAlive: false };

  public async run(): Promise<void> {
    const customer = await Customer.query().select('id', 'code').where('code', 'ABCD596133').first();
    if (!customer) {
      this.logger.error('Customer not found');
      process.exit(1);
    }

    const params = { fromDate: '2026-01-01 00:00:00', toDate: '2026-12-31 23:59:59', customerId: customer!.id };
    const total = await RewardServiceReadClient.countCustomerRewardReportRows(params);
    this.logger.info(`total=${total}`);

    const rows = await RewardServiceReadClient.fetchCustomerRewardReportRows({ ...params, offset: 0, limit: 10 });
    this.logger.info(`rows=${rows.length}`);
    for (const row of rows) {
      this.logger.info(JSON.stringify(row));
    }
    process.exit(0);
  }
}
