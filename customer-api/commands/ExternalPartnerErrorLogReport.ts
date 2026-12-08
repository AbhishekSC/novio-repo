import { BaseCommand, Kernel, flags } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';
import ExternalPartnerApiErrorLogReport from 'App/Reports/ExternalPartnerApiErrorLogReport';
import { DateTime } from 'luxon';

export default class ExternalPartnerErrorLogReport extends BaseCommand {
  public static commandName = 'report:external-partner-api-error-log';

  public static description = 'Report to log external api errors';

  public static settings = {
    loadApp: true,
  };

  @flags.string({ description: 'Date from which to generate the report.' })
  public from: string;

  @flags.string({ description: 'Date till when to generate the report.' })
  public to: string;

  constructor(application: ApplicationContract, kernel: Kernel) {
    super(application, kernel);
  }

  public async run(): Promise<void> {
    this.logger.info('PROCESS STARTED!!!');

    let startDate = DateTime.now().minus({ days: 1 }).startOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
    let endDate = DateTime.now().minus({ days: 1 }).endOf('day').toFormat('yyyy-MM-dd HH:mm:ss');

    if (this.from) {
      startDate = DateTime.fromFormat(this.from, 'yyyy-MM-dd').startOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
    }
    if (this.to) {
      endDate = DateTime.fromFormat(this.to, 'yyyy-MM-dd').endOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
    }

    const externalPartnerReport = new ExternalPartnerApiErrorLogReport();
    await externalPartnerReport.sendEmailReport(startDate, endDate);

    this.logger.info('PROCESS COMPLETED');
  }
}
