import { BaseCommand, flags, Kernel } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';
import CustomerBureauMisReport from 'App/Reports/CustomerBureauMisReport';
import { DateTime } from 'luxon';

export default class CustomerBureauReport extends BaseCommand {
  public static commandName = 'bureau:report-mis';

  public static description = 'Generate Customer Bureau new MIS Report.';

  public static settings = {
    loadApp: true,
  };

  @flags.string({ description: 'Date from which to generate the new MIS report(inclusive).' })
  public from: string;

  @flags.string({ description: 'Date till when to generate the new MIS report (inclusive).' })
  public to: string;

  @flags.string({ description: 'Type for generate the new MIS report' })
  public type: string;

  constructor(application: ApplicationContract, kernel: Kernel) {
    super(application, kernel);
  }

  public async run(): Promise<void> {
    this.logger.log('Process Started');
    let startDate = DateTime.now().minus({ days: 1 }).startOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
    let endDate = DateTime.now().minus({ year: 1 }).startOf('day').toFormat('yyyy-MM-dd HH:mm:ss');

    if (this.from) {
      startDate = DateTime.fromFormat(this.from, 'yyyy-MM-dd').startOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
    }
    if (this.to) {
      endDate = DateTime.fromFormat(this.to, 'yyyy-MM-dd').endOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
    }

    const bureauMisReportService = new CustomerBureauMisReport();
    const file = await bureauMisReportService.generateCustomerBureauReport(startDate, endDate);
    console.log(file);

    this.logger.log('Process Completed');
    process.exit();
  }
}
