import { BaseCommand, Kernel, args } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';
import PaymentTransaction from 'App/Models/PaymentTransaction';
import PaymentStatusQueue from 'App/Queues/PaymentStatusQueue';
import Utils from 'App/Utils/Utils';
import { AirpayTransactionProductTypeEnum } from 'Contracts/enums/Airpay';
import { PaymentTransactionStatusEnum } from 'Contracts/enums/Customer';
import { PaymentGatewayEnum } from 'Contracts/enums/OnArrival';
import { CountType } from 'Contracts/types/Core';

export default class PaymentStatusUpdate extends BaseCommand {
  public static commandName = 'payment:status-update';

  public static description = 'Update status of pending payment transactions';

  @args.string({
    description: 'Payment gateway (AIRPAY, PAYU)',
    required: false,
  })
  public paymentGateway?: PaymentGatewayEnum;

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
      const batchSize = 1000;

      const countQuery = PaymentTransaction.query()
        .pojo<CountType>()
        .count('id')
        .whereIn(PaymentTransaction.queryColumn('transactionStatus'), [
          PaymentTransactionStatusEnum.PENDING,
          PaymentTransactionStatusEnum.TRANSACTION_IN_PROCESS,
          PaymentTransactionStatusEnum.REFUND_INITIATED,
        ])
        .andWhereRaw(`${PaymentTransaction.queryColumn('createdAt')} < NOW() - INTERVAL '15 MINUTES'`)
        .andWhereNot((query) => {
          query
            .where(PaymentTransaction.queryColumn('transactionStatus'), PaymentTransactionStatusEnum.REFUND_INITIATED)
            .andWhere(PaymentTransaction.queryColumn('productType'), AirpayTransactionProductTypeEnum.FLIGHT_BOOKING);
        });

      if (this.paymentGateway) {
        countQuery.andWhere(PaymentTransaction.queryColumn('paymentGateway'), this.paymentGateway);
      }

      const [{ count }] = await countQuery;

      const loopSize = Math.ceil(count / batchSize);

      for (let index = 0; index < loopSize; index++) {
        const offset = index * batchSize;

        const paymentTransactionsQuery = PaymentTransaction.query()
          .whereIn(PaymentTransaction.queryColumn('transactionStatus'), [
            PaymentTransactionStatusEnum.PENDING,
            PaymentTransactionStatusEnum.TRANSACTION_IN_PROCESS,
            PaymentTransactionStatusEnum.REFUND_INITIATED,
          ])
          .andWhereRaw(`${PaymentTransaction.queryColumn('createdAt')} < NOW() - INTERVAL '15 MINUTES'`)
          .andWhereNot((query) => {
            query
              .where(PaymentTransaction.queryColumn('transactionStatus'), PaymentTransactionStatusEnum.REFUND_INITIATED)
              .andWhere(PaymentTransaction.queryColumn('productType'), AirpayTransactionProductTypeEnum.FLIGHT_BOOKING);
          });

        if (this.paymentGateway) {
          paymentTransactionsQuery.andWhere(PaymentTransaction.queryColumn('paymentGateway'), this.paymentGateway);
        }

        const paymentTransactions = await paymentTransactionsQuery
          .orderBy(PaymentTransaction.queryColumn('createdAt'), 'asc')
          .offset(offset)
          .limit(batchSize);

        for (const [entry, paymentTransaction] of paymentTransactions.entries()) {
          await PaymentStatusQueue.send({
            transactionId: paymentTransaction.id,
            status: paymentTransaction.transactionStatus,
            paymentGateway: paymentTransaction.paymentGateway,
          });

          this.logger.logUpdate(`PROGRESS: ${Utils.getProgressBar(index * batchSize + entry + 1, count)}`);
        }
      }
      this.logger.info('PROCESS STOPPED!!!');
    } catch (error) {
      console.log(error);
    }
  }
}
