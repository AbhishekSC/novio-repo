import { BaseCommand, Kernel } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';
import PaymentTransaction from 'App/Models/PaymentTransaction';
import Utils from 'App/Utils/Utils';
import { PaymentTransactionStatusEnum } from 'Contracts/enums/Customer';
import { CountType } from 'Contracts/types/Core';
import PaymentStatusQueue from 'App/Queues/PaymentStatusQueue';

export default class MarkTransactionCancelledOnMissingCallback extends BaseCommand {
  public static commandName = 'payment:mark-cancelled-for-missing-callback';

  public static description = `
    Process payment transactions that are stuck in PENDING state
    due to missing payment gateway callbacks/webhooks.
  `;

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  constructor(application: ApplicationContract, kernel: Kernel) {
    super(application, kernel);
  }

  public async run(): Promise<void> {
    try {
      this.logger.info('PROCESS STARTED!!!');
      const batchSize = 100;

      const [{ count }] = await PaymentTransaction.query()
        .pojo<CountType>()
        .count('id')
        .where({ transactionStatus: PaymentTransactionStatusEnum.PENDING })
        .andWhere((whereQuery) => {
          whereQuery.whereRaw(
            `(${PaymentTransaction.queryColumn(
              'meta',
            )}->> 'redirectedDate')::timestamp BETWEEN (NOW() - INTERVAL '3 MINUTES') AND (NOW() - INTERVAL '1 MINUTE')`,
          );
          whereQuery.orWhereRaw(
            `${PaymentTransaction.queryColumn(
              'createdAt',
            )} BETWEEN NOW() - INTERVAL '24 HOURS' AND NOW() - INTERVAL '1 HOUR'`,
          );
        });

      const loopSize = Math.ceil(count / batchSize);
      for (let index = 0; index < loopSize; index++) {
        const offset = index * batchSize;
        const transactions = await PaymentTransaction.query()
          .select(
            PaymentTransaction.queryColumn('id'),
            PaymentTransaction.queryColumn('meta'),
            PaymentTransaction.queryColumn('customerId'),
            PaymentTransaction.queryColumn('orderId'),
            PaymentTransaction.queryColumn('paymentGateway'),
            PaymentTransaction.queryColumn('transactionStatus'),
          )
          .where({ transactionStatus: PaymentTransactionStatusEnum.PENDING })
          .andWhere((whereQuery) => {
            whereQuery.whereRaw(
              `(${PaymentTransaction.queryColumn(
                'meta',
              )}->> 'redirectedDate')::timestamp BETWEEN (NOW() - INTERVAL '3 MINUTES') AND (NOW() - INTERVAL '1 MINUTE')`,
            );
            whereQuery.orWhereRaw(
              `${PaymentTransaction.queryColumn(
                'createdAt',
              )} BETWEEN NOW() - INTERVAL '24 HOURS' AND NOW() - INTERVAL '1 HOUR'`,
            );
          })
          .orderBy(PaymentTransaction.queryColumn('createdAt'), 'asc')
          .offset(offset)
          .limit(batchSize);

        for (const [entry, transaction] of transactions.entries()) {
          const [{ count: isTransactionPending }] = await PaymentTransaction.query()
            .pojo<CountType>()
            .count('*')
            .where({ id: transaction.id })
            .andWhere({ transactionStatus: PaymentTransactionStatusEnum.PENDING });
          if (isTransactionPending) {
            await PaymentStatusQueue.send({
              transactionId: transaction.id,
              status: transaction.transactionStatus,
              paymentGateway: transaction.paymentGateway,
            });
          }
          this.logger.logUpdate(`PROGRESS: ${Utils.getProgressBar(index * batchSize + entry + 1, count)}`);
        }
      }
      this.logger.info('PROCESS STOPPED!!!');
    } catch (error) {
      console.log(error);
    }
  }
}
