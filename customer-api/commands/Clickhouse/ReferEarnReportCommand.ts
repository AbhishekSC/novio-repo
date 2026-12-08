import { BaseCommand, flags, Kernel } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';
import ReferEarnReport, { ReferEarnReportTypeEnum } from 'App/Reports/ReferEarnReport';
import Utils from 'App/Utils/Utils';

export default class ReferEarnReportCommand extends BaseCommand {
  public static readonly commandName = 'report:refer-earn-report';

  public static readonly description = 'Generate Refer Earn ClickHouse report and share via email';

  public static readonly settings = {
    loadApp: true,
  };

  @flags.string({ description: 'Report type: credit-coin or referral' })
  public type: string;

  constructor(application: ApplicationContract, kernel: Kernel) {
    super(application, kernel);
  }

  public async run(): Promise<void> {
    const reportType = (this.type || ReferEarnReportTypeEnum.REFERRAL) as ReferEarnReportTypeEnum;

    const allowedTypes = Object.values(ReferEarnReportTypeEnum) as string[];
    if (!allowedTypes.includes(reportType)) {
      this.logger.error(`Invalid type "${this.type}". Allowed values: ${allowedTypes.join(', ')}`);
      process.exit(1);
    }

    this.logger.info('PROCESS STARTED!!!');

    const startTime = process.hrtime.bigint();
    const link = await ReferEarnReport.generateAndShareReport({
      type: reportType,
    });
    const endTime = process.hrtime.bigint();

    this.logger.info(`Report link: ${link}`);
    this.logger.info(`Execution time: ${Utils.ms(startTime, endTime)}`);
    this.logger.info('PROCESS STOPPED!!!');
    process.exit();
  }
}
