import { BaseCommand, Kernel, flags } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';
import MixPanelQueueLog from 'App/Models/MixPanelQueueLog';
import MixPanelQueue from 'App/Queues/MixPanelQueue';
import Utils from 'App/Utils/Utils';
import { CountType } from 'Contracts/types/Core';

export default class MixPanelRetryEvent extends BaseCommand {
  public static commandName = 'mixpanel:retry';

  public static description = 'Retry failed mixpanel events';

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

    const [{ count }] = await MixPanelQueueLog.query()
      .pojo<CountType>()
      .count('*')
      .where({ error: true, sent: false })
      .andWhereRaw(`retry_count <= 10`);

    const loopSize = Math.ceil(count / batchSize);
    for (let index = 0; index < loopSize; index++) {
      const errorLogs = await MixPanelQueueLog.query()
        .pojo<{ id: number; retryCount: number }>()
        .select({ id: 'id', retryCount: 'retry_count' })
        .where({ error: true, sent: false })
        .andWhereRaw(`retry_count <= 10`)
        .offset(index * batchSize)
        .limit(batchSize);

      for (const [entry, errorLog] of errorLogs.entries()) {
        await MixPanelQueue.retry({ mixPanelQueueLogId: errorLog.id });

        await MixPanelQueueLog.validateUpdate(errorLog.id, {
          retryCount: errorLog.retryCount + 1,
        });

        this.logger.logUpdate(`RETRY PROGRESS: ${Utils.getProgressBar(index * batchSize + entry + 1, count)}`);
      }
    }
    this.logger.info('PROCESS STOPPED!!!');
  }
}
