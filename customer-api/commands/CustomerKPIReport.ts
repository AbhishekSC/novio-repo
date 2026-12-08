import { BaseCommand, Kernel } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';
import CustomerKPIReport from 'App/Reports/CustomerKPIReport';

export default class CustomerKpiReport extends BaseCommand {
  public static commandName = 'customer:kpi-report';

  public static description = 'Generate Customer KPI Report';

  public static settings = {
    loadApp: true,
  };

  constructor(application: ApplicationContract, kernel: Kernel) {
    super(application, kernel);
  }

  public async run(): Promise<void> {
    const customerKpiReport = new CustomerKPIReport();
    await customerKpiReport.sendEmailReport();
    process.exit();
  }
}
