import { BaseCommand, Kernel, flags } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';
import IobRazorpayWebhookLog from 'App/Models/IobRazorpayWebhookLog';
import RazorpayWebhookQueue from 'App/Queues/RazorpayWebhookQueue';
import Utils from 'App/Utils/Utils';
import { CountType } from 'Contracts/types/Core';

export default class RazorpayWebhookRetry extends BaseCommand {
  public static commandName = 'razorpay:webhook-retry';

  public static description = 'Retry failed razorpay webhook events';

  @flags.number({ description: 'Manually change the batch size of the log entries' })
  public batchSize: string;

  @flags.string({ description: 'From date (YYYY-MM-DD)' })
  public from: string;

  @flags.string({ description: 'To date (YYYY-MM-DD)' })
  public to: string;

  @flags.number({ description: 'Razorpay transaction ID' })
  public transactionId: number;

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

    const [{ count }] = await IobRazorpayWebhookLog.query()
      .pojo<CountType>()
      .count('*')
      .where({ error: true, processed: false })
      .andWhereRaw(`retry_count <= 10`)
      .if(this.from, (query) => query.where('created_at', '>=', this.from))
      .if(this.to, (query) => query.where('created_at', '<=', this.to))
      .if(this.transactionId, (query) => query.where('razorpay_transaction_id', this.transactionId));

    const loopSize = Math.ceil(count / batchSize);

    for (let index = 0; index < loopSize; index++) {
      const errorLogs = await IobRazorpayWebhookLog.query()
        .pojo<{ id: number; retryCount: number }>()
        .select({ id: 'id', retryCount: 'retry_count' })
        .where({ error: true, processed: false })
        .andWhereRaw(`retry_count <= 3`)
        .if(this.from, (query) => query.where('created_at', '>=', this.from))
        .if(this.to, (query) => query.where('created_at', '<=', this.to))
        .if(this.transactionId, (query) => query.where('razorpay_transaction_id', this.transactionId))
        .offset(index * batchSize)
        .orderBy(IobRazorpayWebhookLog.queryColumn('createdAt'))
        .limit(batchSize);

      for (const [entry, errorLog] of errorLogs.entries()) {
        await RazorpayWebhookQueue.retry({ razorpayWebhookLogId: errorLog.id });

        await IobRazorpayWebhookLog.updateOneBy(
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
