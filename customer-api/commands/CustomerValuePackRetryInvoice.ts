import { BaseCommand, Kernel, flags } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';

import CustomerValuePack from 'App/Models/CustomerValuePack';
import ValuePackService from 'App/Services/ValuePackService';
import Utils from 'App/Utils/Utils';
import { CustomerStatusEnum } from 'Contracts/enums/Customer';
import { PaymentTransactionStatusEnum } from 'Contracts/enums/Customer';
import { CountType } from 'Contracts/types/Core';

export default class CustomerValuePackRetryInvoice extends BaseCommand {
  public static commandName = 'value-pack:retry-invoice';

  public static description = 'Generate invoice for existing customers value packs';

  @flags.number({ description: 'Manually change the batch size of the entries' })
  public batchSize: string;

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  constructor(application: ApplicationContract, kernel: Kernel) {
    super(application, kernel);
  }

  public async run(): Promise<void> {
    this.logger.info('PROCESS STARTED!!!');
    const batchSize = Number(this.batchSize ?? 100);

    const [{ count }] = await CustomerValuePack.query()
      .pojo<CountType>()
      .count('*')
      .whereNull(CustomerValuePack.queryColumn('invoiceNumber'))
      .andWhere(CustomerValuePack.queryColumn('transactionStatus'), PaymentTransactionStatusEnum.SUCCESS)
      .preload('customer', (customerQuery) => customerQuery.where({ status: CustomerStatusEnum.APPROVED }));

    const loopSize = Math.ceil(count / batchSize);

    for (let index = 0; index < loopSize; index++) {
      const customerValuePacksWithoutInvoice = await CustomerValuePack.query()
        .whereNull(CustomerValuePack.queryColumn('invoiceNumber'))
        .andWhere(CustomerValuePack.queryColumn('transactionStatus'), PaymentTransactionStatusEnum.SUCCESS)
        .preload('customer', (customerQuery) => customerQuery.where({ status: CustomerStatusEnum.APPROVED }))
        .orderBy(CustomerValuePack.queryColumn('createdAt'), 'asc')
        .offset(index * batchSize)
        .limit(batchSize);

      for (const [entry, customerValuePack] of customerValuePacksWithoutInvoice.entries()) {
        try {
          await ValuePackService.generateValuePackInvoice(customerValuePack.customerId, {
            valuePackId: customerValuePack.valuePackId,
          });
        } catch (error) {
          this.logger.info(error);
        }
        this.logger.logUpdate(`RETRY PROGRESS: ${Utils.getProgressBar(index * batchSize + entry + 1, count)}`);
      }
    }
    this.logger.info('PROCESS STOPPED!!!');
  }
}
