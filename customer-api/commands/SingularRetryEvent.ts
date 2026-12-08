import { BaseCommand, Kernel, flags } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';

import Utils from 'App/Utils/Utils';
import { CountType } from 'Contracts/types/Core';
import SingularQueue from 'App/Queues/SingularQueue';
import SingularQueueLog from 'App/Models/SingularQueueLog';

export default class SingularRetryEvent extends BaseCommand {
  public static commandName = 'singular:retry';

  public static description = 'Retry failed singular events';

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

    const [{ count }] = await SingularQueueLog.query()
      .pojo<CountType>()
      .count('*')
      .where({ error: true, sent: false })
      .andWhereRaw(`retry_count <= 10`);

    const loopSize = Math.ceil(count / batchSize);
    for (let index = 0; index < loopSize; index++) {
      const errorLogs = await SingularQueueLog.query()
        .pojo<{ id: number; retryCount: number }>()
        .select({ id: 'id', retryCount: 'retry_count' })
        .where({ error: true, sent: false })
        .andWhereRaw(`retry_count <= 10`)
        .offset(index * batchSize)
        .limit(batchSize);

      for (const [entry, errorLog] of errorLogs.entries()) {
        await SingularQueue.retry({ singularQueueLogId: errorLog.id });
        await SingularQueueLog.validateUpdate(errorLog.id, {
          retryCount: errorLog.retryCount + 1,
        });
        this.logger.logUpdate(`RETRY PROGRESS: ${Utils.getProgressBar(index * batchSize + entry + 1, count)}`);
      }
    }
    this.logger.info('PROCESS STOPPED!!!');
  }
}
