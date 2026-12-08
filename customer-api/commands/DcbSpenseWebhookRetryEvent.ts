import { BaseCommand, Kernel, flags } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';
import DcbWebhookLog from 'App/Models/DcbWebhookLog';
import DcbSpenseWebhookQueue from 'App/Queues/DcbSpenseWebhookQueue';
import Utils from 'App/Utils/Utils';
import { CountType } from 'Contracts/types/Core';

export default class DcbSpenseWebhookRetryEvent extends BaseCommand {
  public static commandName = 'dcb:spense-webhook-retry';

  public static description = 'Retry failed Webhook events we received from Dcb Spense';

  @flags.number({ description: 'Manually change the batch size of the log entries' })
  public batchSize: string;

  @flags.array({ description: ' Dcb spense webhook log Ids to retry' })
  public ids: string[];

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

    const [{ count }] = await DcbWebhookLog.query()
      .pojo<CountType>()
      .count('*')
      .where({ error: true, processed: false })
      .andWhereRaw(`retry_count <= 10`)
      .if(this.ids?.length, (ifQuery) => {
        ifQuery.andWhereIn('id', this.ids);
      });

    const loopSize = Math.ceil(count / batchSize);

    for (let index = 0; index < loopSize; index++) {
      const dcbWebhookLogs = await DcbWebhookLog.query()
        .pojo<{ id: number; retryCount: number }>()
        .select({ id: 'id', retryCount: 'retry_count' })
        .where({ error: true, processed: false })
        .andWhereRaw(`retry_count <= 10`)
        .if(this.ids?.length, (ifQuery) => {
          ifQuery.andWhereIn('id', this.ids);
        })
        .orderBy(DcbWebhookLog.columnName('createdAt'))
        .offset(index * batchSize)
        .limit(batchSize);

      for (const [entry, dcbWebhookLog] of dcbWebhookLogs.entries()) {
        await DcbSpenseWebhookQueue.retry({ dcbWebhookLogId: dcbWebhookLog.id });
        await DcbWebhookLog.validateUpdate(dcbWebhookLog.id, {
          retryCount: dcbWebhookLog.retryCount + 1,
        });
        this.logger.logUpdate(`RETRY PROGRESS: ${Utils.getProgressBar(index * batchSize + entry + 1, count)}`);
      }
    }

    this.logger.info('PROCESS STOPPED!!!');
    process.exit();
  }
}
