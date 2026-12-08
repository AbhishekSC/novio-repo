import { BaseCommand, flags, Kernel } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';
import Utils from 'App/Utils/Utils';
import UpiClickhouseReport, { UpiWebhookReportTypeEnum } from 'App/Reports/UpiClickhouseReport';

export default class UpiWebhookReportCommand extends BaseCommand {
  public static readonly commandName = 'report:upi-webhook';

  public static readonly description = 'Generate UPI webhook report and share via email';

  public static readonly settings = {
    loadApp: true,
  };

  @flags.string({ description: 'Report type: raw or parsed' })
  public type: string;

  constructor(application: ApplicationContract, kernel: Kernel) {
    super(application, kernel);
  }

  public async run(): Promise<void> {
    const reportType = (this.type || UpiWebhookReportTypeEnum.PARSED) as UpiWebhookReportTypeEnum;
    const allowedTypes = Object.values(UpiWebhookReportTypeEnum) as string[];

    if (!allowedTypes.includes(reportType)) {
      this.logger.error(`Invalid type "${this.type}". Allowed values: ${allowedTypes.join(', ')}`);
      process.exit(1);
    }

    this.logger.info('PROCESS STARTED!!!');

    const startTime = process.hrtime.bigint();
    const link = await UpiClickhouseReport.generateReport({
      type: reportType,
    });
    const endTime = process.hrtime.bigint();

    this.logger.info(`Report link: ${link}`);
    this.logger.info(`Execution time: ${Utils.ms(startTime, endTime)}`);
    this.logger.info('PROCESS STOPPED!!!');
    process.exit();
  }
}
