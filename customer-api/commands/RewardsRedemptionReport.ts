import { BaseCommand, flags, Kernel } from '@adonisjs/core/build/standalone';
import { DateTime } from 'luxon';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';
import AdminReportDownloadQueue from 'App/Queues/AdminReportDownloadQueue';
import EmailQueue, { EmailQueueOptions } from 'App/Queues/EmailQueue';
import { EmailTemplateEnum } from 'Contracts/enums/EmailTemplateEnum';

export default class RewardsRedemptionReport extends BaseCommand {
  public static commandName = 'report:rewards-redemption';

  public static description =
    'Command to send customer reward redemption report of previous month on every start of month';

  public static settings = {
    loadApp: true,
  };

  @flags.string({ description: 'Date from which to generate the report(inclusive).' })
  public from: string;

  @flags.string({ description: 'Date till when to generate the report(inclusive).' })
  public to: string;

  constructor(application: ApplicationContract, kernel: Kernel) {
    super(application, kernel);
  }

  public async run(): Promise<void> {
    this.logger.info('PROCESS STARTED!!!');

    let fromDate = DateTime.now().minus({ months: 1 }).startOf('month');

    let toDate = DateTime.now().minus({ months: 1 }).endOf('month');

    if (this.from) {
      const parsedFromDate = DateTime.fromFormat(this.from, 'yyyy-MM-dd').startOf('day');
      if (!parsedFromDate.isValid) {
        this.logger.error(`Invalid 'from' date format: ${this.from}`);
        process.exit(1);
      }
      fromDate = parsedFromDate;
    }

    if (this.to) {
      const parsedToDate = DateTime.fromFormat(this.to, 'yyyy-MM-dd').endOf('day');
      if (!parsedToDate.isValid) {
        this.logger.error(`Invalid 'to' date format: ${this.to}`);
        process.exit(1);
      }
      toDate = parsedToDate;
    }

    const hrStart = process.hrtime();
    const link = await AdminReportDownloadQueue.generateCustomerRewardReport({
      fromDate: fromDate.toFormat('yyyy-MM-dd HH:mm:ss'),
      toDate: toDate.toFormat('yyyy-MM-dd HH:mm:ss'),
      isRewardSuccessReport: false,
    });

    const emailOptions: EmailQueueOptions = {
      template: EmailTemplateEnum.REWARDS_REDEMPTION_REPORT,
      email: [
        'finance@credilio.in',
        'product@credilio.in',
        'manoj.chaurasiya@credilio.in',
        'rolvy@credilio.in',
        'munjal@credilio.in',
        'mrinal@credilio.in',
      ],
      params: {
        subject: `Rewards Redemption Report - from ${fromDate.toFormat('dd-MM-yyyy')} to ${toDate.toFormat(
          'dd-MM-yyyy',
        )}`,
        text: `Attached is the Rewards Redemption Report for ${fromDate.toFormat('dd-MM-yyyy')}.`,
        link,
      },
    };

    await EmailQueue.sendInstant(emailOptions);

    const hrEnd = process.hrtime(hrStart);
    this.logger.info(`Execution time: ${hrEnd[0]}, ${hrEnd[1] / 1000000}`, 'STATS');
    this.logger.info('PROCESS STOPPED!!!');
    process.exit();
  }
}
