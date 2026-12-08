import { BaseCommand, flags, Kernel } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';
import Customer from 'App/Models/Customer';
import OliveUpiWebhookLog from 'App/Models/OliveUpiWebhookLog';
import CustomerUpiAccountService from 'App/Services/CustomerUpiAccountService';
import Utils from 'App/Utils/Utils';
import { CountType } from 'Contracts/types/Core';
import { DateTime } from 'luxon';

const excludeCustomerIds: number[] = [1769150390296533, 1779901419715127];

export default class CustomerUpiAccountMigrateProfile extends BaseCommand {
  public static commandName = 'customer-upi-account:sync-profile-vpas';

  public static description =
    'Sync partner onboard and profile VPA webhook logs into customer UPI accounts and update customer profile VPAs';

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  @flags.string({ description: 'provide a start date' })
  public from: string;

  @flags.string({ description: 'provide a end date' })
  public to: string;

  constructor(application: ApplicationContract, kernel: Kernel) {
    super(application, kernel);
  }

  public async run(): Promise<void> {
    this.logger.info('CUSTOMER UPI ACCOUNT PROFILE MIGRATION STARTED!!!');
    try {
      const startTime = process.hrtime.bigint();
      const batchSize = 500;

      let startDate = DateTime.now().minus({ days: 1 }).startOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
      let endDate = DateTime.now().minus({ days: 1 }).endOf('day').toFormat('yyyy-MM-dd HH:mm:ss');

      if (this.from) {
        startDate = DateTime.fromFormat(this.from, 'yyyy-MM-dd').startOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
      }

      if (this.to) {
        endDate = DateTime.fromFormat(this.to, 'yyyy-MM-dd').endOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
      }

      const customersQuery = Customer.query()
        .if(this.from && this.to, (ifQuery) => {
          ifQuery.whereBetween(Customer.columnName('createdAt'), [startDate, endDate]);
        })
        .whereNotIn(Customer.columnName('id'), excludeCustomerIds)
        .whereHas('oliveUpiWebhookLogs', (webhookLogQuery) => {
          CustomerUpiAccountService.applyPartnerAndProfileVpaWebhookLogFilters(webhookLogQuery);
        });

      const [{ count }] = await customersQuery.clone().count('* as count').pojo<CountType>();

      if (!count) {
        this.logger.info('No Customers Found!');
        process.exit();
      }

      const totalCustomers = Number(count);
      const totalBatches = Math.ceil(totalCustomers / batchSize);

      for (let batchIndex = 0; batchIndex < totalBatches; batchIndex++) {
        const offset = batchIndex * batchSize;

        const customers = await customersQuery
          .clone()
          .select([Customer.columnName('id'), Customer.columnName('oliveUpiVpa')])
          .orderBy(Customer.columnName('id'), 'asc')
          .offset(offset)
          .limit(batchSize)
          .preload('oliveUpiWebhookLogs', (webhookLogQuery) => {
            CustomerUpiAccountService.applyPartnerAndProfileVpaWebhookLogFilters(webhookLogQuery);
            webhookLogQuery.orderBy(OliveUpiWebhookLog.columnName('createdAt'), 'asc');
          });

        for (const [rowIndex, customer] of customers.entries()) {
          await CustomerUpiAccountService.syncCustomerVpasFromWebhookLogs(
            customer.id,
            customer.oliveUpiWebhookLogs,
            customer.oliveUpiVpa,
          );
          this.logger.logUpdate(
            `PROGRESS: ${Utils.getProgressBar(batchIndex * batchSize + rowIndex + 1, totalCustomers)}`,
          );
        }
      }

      const endTime = process.hrtime.bigint();

      this.logger.info(`Execution time: ${Utils.ms(startTime, endTime)}`);
      this.logger.info('CUSTOMER UPI ACCOUNT PROFILE MIGRATION COMPLETED!!!');
    } catch (error) {
      this.logger.error(error);
    }

    process.exit();
  }
}
