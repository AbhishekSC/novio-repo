import { BaseCommand, Kernel, flags } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';
import SbmCallbackReports from 'App/Reports/SbmCallbackReport';
import { DateTime } from 'luxon';

export default class SbmCallbackReport extends BaseCommand {
  public static commandName = 'report:sbm-callback-report';

  public static description = 'Generate SBM Callback Report and send via email';

  public static settings = {
    loadApp: true,
  };

  @flags.string({ description: 'Start Date for the report' })
  public from: string;

  @flags.string({ description: 'End Date for the report' })
  public to: string;

  constructor(application: ApplicationContract, kernel: Kernel) {
    super(application, kernel);
  }

  public async run(): Promise<void> {
    this.logger.info('PROCESS STARTED!!!');

    let startDate = DateTime.now().minus({ days: 5 }).toFormat('yyyy-MM-dd HH:mm:ss');

    let endDate = DateTime.now().endOf('day').toFormat('yyyy-MM-dd HH:mm:ss');

    if (this.from) {
      startDate = DateTime.fromFormat(this.from, 'yyyy-MM-dd').startOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
    }

    if (this.to) {
      endDate = DateTime.fromFormat(this.to, 'yyyy-MM-dd').endOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
    }
    const hrStart = process.hrtime();
    const sbmreport = new SbmCallbackReports();

    await sbmreport.generateSBMCallbackReport(startDate, endDate);

    const hrEnd = process.hrtime(hrStart);
    this.logger.info(`Execution time: ${hrEnd[0]}, ${hrEnd[1] / 1000000}`, 'STATS');
    this.logger.info('PROCESS STOPPED!!!');
    process.exit();
  }
}
