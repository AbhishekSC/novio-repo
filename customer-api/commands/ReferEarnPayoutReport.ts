import { BaseCommand, Kernel } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';
import ReferEarnPayoutReport from 'App/Reports/ReferEarnPayoutReport';
import Utils from 'App/Utils/Utils';

export default class ReferEarnPayoutReportCommand extends BaseCommand {
  public static commandName = 'report:refer-earn-payout';

  public static description = 'Generate ReferEarn Payout Report and send via email';

  public static settings = {
    loadApp: true,
  };

  constructor(application: ApplicationContract, kernel: Kernel) {
    super(application, kernel);
  }

  public async run(): Promise<void> {
    this.logger.info('REFER EARN PAYOUT REPORT PROCESS STARTED!!!');

    const startTime = process.hrtime.bigint();
    const report = new ReferEarnPayoutReport();
    await report.generateAndSendReport();
    const endTime = process.hrtime.bigint();

    this.logger.info(`Execution time: ${Utils.ms(startTime, endTime)}`);
    this.logger.info('REFER EARN PAYOUT REPORT PROCESS STOPPED!!!');
    process.exit();
  }
}
