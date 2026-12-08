import { BaseCommand, Kernel, flags } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';
import CustomerValuePack from 'App/Models/CustomerValuePack';
import ThriweQueue from 'App/Queues/ThriweQueue';
import ValuePackService from 'App/Services/ValuePackService';
import { MAX_THRIWE_RETRY_COUNT } from 'Contracts/constants/ValuePack';
import { PaymentTransactionStatusEnum } from 'Contracts/enums/Customer';

export default class ThriweRetry extends BaseCommand {
  public static commandName = 'thriwe:retry';

  public static description = `Retry thriwe for value pack which is in pending status. if retry is more than ${MAX_THRIWE_RETRY_COUNT}, refund api and change status to refunded`;

  @flags.number({ description: 'Customer value pack id' })
  public id: number;

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  constructor(application: ApplicationContract, kernel: Kernel) {
    super(application, kernel);
  }

  public async run(): Promise<void> {
    const customerValuePacks = await CustomerValuePack.query()
      .select([
        CustomerValuePack.queryColumn('id'),
        CustomerValuePack.queryColumn('retryCount'),
        CustomerValuePack.queryColumn('transactionId'),
      ])
      .whereIn(CustomerValuePack.queryColumn('transactionStatus'), [
        PaymentTransactionStatusEnum.PENDING,
        PaymentTransactionStatusEnum.FAILED,
      ])
      .whereRaw(
        `${CustomerValuePack.queryColumn(
          'createdAt',
        )} BETWEEN NOW() - INTERVAL '30 MINUTES' AND NOW() - INTERVAL '1 MINUTE'`,
      )
      .andWhereRaw(`${CustomerValuePack.queryColumn('retryCount')} <= ${MAX_THRIWE_RETRY_COUNT}`)
      .if(this.id, (ifQuery) => {
        ifQuery.where(CustomerValuePack.queryColumn('id'), this.id);
      });

    for (const customerValuePack of customerValuePacks) {
      if (customerValuePack.retryCount === MAX_THRIWE_RETRY_COUNT) {
        await ValuePackService.initiateValuePackAndTransactionRefund(customerValuePack);
      } else {
        await ThriweQueue.retry({ customerValuePackId: customerValuePack.id });
        await CustomerValuePack.updateOneBy(
          { id: customerValuePack.id },
          {
            retryCount: customerValuePack.retryCount + 1,
          },
        );
      }
    }
  }
}
