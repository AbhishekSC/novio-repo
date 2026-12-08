import { BaseCommand, Kernel } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';
import Customer from 'App/Models/Customer';
import UpiCustomerAccountService from 'App/Services/Clickhouse/UpiCustomerAccountService';
import Utils from 'App/Utils/Utils';
import _ from 'lodash';

export default class UpdateCustomerNovioCardVpa extends BaseCommand {
  public static commandName = 'customer:sync-novio-card-flag';

  public static description =
    'Update Customer Table and mark isNovioCreditCardOnUpi true based on user who has already novio card upi';

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  constructor(application: ApplicationContract, kernel: Kernel) {
    super(application, kernel);
  }

  public async run(): Promise<void> {
    this.logger.info('CUSTOMER NOVIO CARD ON UPI FLAG SYNC STARTED!!!');
    try {
      const startTime = process.hrtime.bigint();
      const batchSize = 500;

      const customerCodes = await UpiCustomerAccountService.getNovioCardUpiCustomerCodes();

      if (!customerCodes.length) {
        this.logger.info('No customers found');
        process.exit();
      }

      this.logger.info(`Total customers to update: ${customerCodes.length}`);

      const batches = _.chunk(customerCodes, batchSize);

      for (const [batchIndex, batchCustomerCodes] of batches.entries()) {
        await Customer.query()
          .whereIn(Customer.columnName('code'), batchCustomerCodes)
          .update({ [Customer.columnName('isNovioCreditCardOnUpi')]: true });

        this.logger.logUpdate(
          `PROGRESS: ${Utils.getProgressBar(
            Math.min((batchIndex + 1) * batchSize, customerCodes.length),
            customerCodes.length,
          )}`,
        );
      }

      const endTime = process.hrtime.bigint();
      this.logger.info(`Execution time: ${Utils.ms(startTime, endTime)}`);
      this.logger.info('CUSTOMER NOVIO CARD ON UPI FLAG SYNC COMPLETED!!!');
    } catch (error) {
      this.logger.error(error);
    }

    process.exit();
  }
}
