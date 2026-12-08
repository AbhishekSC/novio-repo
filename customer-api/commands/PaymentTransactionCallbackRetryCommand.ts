import { BaseCommand, Kernel, args, flags } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';
import PaymentWebhookLog from 'App/Models/PaymentWebhookLog';
import AirpayQueue from 'App/Queues/AirpayQueue';
import PayuQueue from 'App/Queues/PayuQueue';
import Utils from 'App/Utils/Utils';
import { PaymentGatewayEnum } from 'Contracts/enums/OnArrival';
import { CountType } from 'Contracts/types/Core';

export default class PaymentTransactionCallbackRetryCommand extends BaseCommand {
  public static commandName = 'payment:transaction_callback_retry';

  public static description = 'Retry failed payment transaction webhook logs';

  @args.string({
    description: 'Payment gateway (AIRPAY, PAYU)',
    required: false,
  })
  public paymentGateway?: PaymentGatewayEnum;

  @flags.number({ description: 'Manually change the batch size of the log entries' })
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

    const batchSize = Number(this.batchSize ?? 1000);

    const countQuery = PaymentWebhookLog.query()
      .pojo<CountType>()
      .count('*')
      .where({ error: true, processed: false })
      .andWhereRaw(`retry_count <= 10`);

    if (this.paymentGateway) {
      countQuery.andWhere(PaymentWebhookLog.queryColumn('paymentGateway'), this.paymentGateway);
    }

    const [{ count }] = await countQuery;

    const loopSize = Math.ceil(count / batchSize);

    for (let index = 0; index < loopSize; index++) {
      const errorLogsQuery = PaymentWebhookLog.query()
        .pojo<{
          id: number;
          retryCount: number;
          paymentGateway: PaymentGatewayEnum;
        }>()
        .select({
          id: 'id',
          retryCount: 'retry_count',
          paymentGateway: 'payment_gateway',
        })
        .where({ error: true, processed: false })
        .andWhereRaw(`retry_count <= 10`);

      if (this.paymentGateway) {
        errorLogsQuery.andWhere(PaymentWebhookLog.queryColumn('paymentGateway'), this.paymentGateway);
      }

      const errorLogs = await errorLogsQuery
        .offset(index * batchSize)
        .orderBy(PaymentWebhookLog.queryColumn('createdAt'))
        .limit(batchSize);

      for (const [entry, errorLog] of errorLogs.entries()) {
        if (errorLog.paymentGateway === PaymentGatewayEnum.PAYU) {
          await PayuQueue.retry({
            paymentWebhookLogId: errorLog.id,
          });
        } else {
          await AirpayQueue.retry({
            airpayWebhookLogId: errorLog.id,
          });
        }

        await PaymentWebhookLog.updateOneBy(
          { id: errorLog.id },
          {
            retryCount: errorLog.retryCount + 1,
          },
        );

        this.logger.logUpdate(`RETRY PROGRESS: ${Utils.getProgressBar(index * batchSize + entry + 1, count)}`);
      }
    }

    this.logger.info('PROCESS STOPPED!!!');
  }
}
