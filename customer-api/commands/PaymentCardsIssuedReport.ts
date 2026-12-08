import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import CustomerPaymentIssuedReport from 'App/Reports/CustomerPaymentIssuedReport';
import Utils from 'App/Utils/Utils';
import { DateTime } from 'luxon';

export default class PaymentCardsIssuedReport extends BaseCommand {
  public static commandName = 'report:payment-cards-issued';

  @flags.string({ description: 'Start Date for the report' })
  public from: string;

  @flags.string({ description: 'End Date for the report' })
  public to: string;

  public static description = '';

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  public async run(): Promise<void> {
    this.logger.info('PROCESS STARTED!!!');
    let startDate = DateTime.now().startOf('day').toUTC().toFormat('yyyy-MM-dd HH:mm:ss');
    let endDate = DateTime.now().endOf('day').toUTC().toFormat('yyyy-MM-dd HH:mm:ss');

    if (this.from) {
      startDate = DateTime.fromJSDate(new Date(this.from)).toUTC().toFormat('yyyy-MM-dd HH:mm:ss');
    }
    if (this.to) {
      endDate = DateTime.fromJSDate(new Date(this.to)).toUTC().toFormat('yyyy-MM-dd HH:mm:ss');
    }
    const startTime = process.hrtime.bigint();
    const paymentIssuedReport = new CustomerPaymentIssuedReport();
    await paymentIssuedReport.generatePaymentIssuedReport(startDate, endDate);

    const endTime = process.hrtime.bigint();
    this.logger.info(`Execution time: ${Utils.ms(startTime, endTime)}`);
    this.logger.info('PROCESS STOPPED!!!');
    process.exit();
  }
}
