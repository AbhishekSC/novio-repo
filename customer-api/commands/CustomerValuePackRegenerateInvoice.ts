import { BaseCommand, Kernel, flags } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';
import { DateTime } from 'luxon';

import CustomerValuePack from 'App/Models/CustomerValuePack';
import ValuePackService from 'App/Services/ValuePackService';
import Utils from 'App/Utils/Utils';
import { CustomerStatusEnum } from 'Contracts/enums/Customer';
import { PaymentTransactionStatusEnum } from 'Contracts/enums/Customer';
import { CountType } from 'Contracts/types/Core';

export default class CustomerValuePackRegenerateInvoice extends BaseCommand {
  public static commandName = 'value-pack:regenerate-invoice';

  public static description = 'Generate invoice for value packs between Jan 1st and Feb 18th 2025';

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

    const startDate = DateTime.fromISO('2025-01-01').startOf('day').toUTC().toString();
    const endDate = DateTime.fromISO('2025-02-18').endOf('day').toUTC().toString();

    const [{ count }] = await CustomerValuePack.query()
      .pojo<CountType>()
      .count('*')
      .andWhere(CustomerValuePack.queryColumn('transactionStatus'), PaymentTransactionStatusEnum.SUCCESS)
      .andWhereBetween(CustomerValuePack.queryColumn('createdAt'), [startDate, endDate])
      .preload('customer', (customerQuery) => customerQuery.where({ status: CustomerStatusEnum.APPROVED }));

    const loopSize = Math.ceil(count / batchSize);

    for (let index = 0; index < loopSize; index++) {
      const customerValuePacksWithoutInvoice = await CustomerValuePack.query()
        .andWhere(CustomerValuePack.queryColumn('transactionStatus'), PaymentTransactionStatusEnum.SUCCESS)
        .andWhereBetween(CustomerValuePack.queryColumn('createdAt'), [startDate, endDate])
        .preload('customer', (customerQuery) => customerQuery.where({ status: CustomerStatusEnum.APPROVED }))
        .orderBy(CustomerValuePack.queryColumn('createdAt'), 'asc')
        .offset(index * batchSize)
        .limit(batchSize);

      for (const [entry, customerValuePack] of customerValuePacksWithoutInvoice.entries()) {
        try {
          await ValuePackService.generateValuePackInvoice(customerValuePack.customerId, {
            valuePackId: customerValuePack.valuePackId,
            isComplementary: customerValuePack?.meta?.isComplementary,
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
