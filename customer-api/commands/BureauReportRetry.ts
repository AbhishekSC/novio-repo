import { BaseCommand, flags, Kernel } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';
import BureauReportQueueLog from 'App/Models/BureauReportQueueLog';
import BureauReportQueue from 'App/Queues/BureauReportQueue';
import Utils from 'App/Utils/Utils';
import { CountType } from 'Contracts/types/Core';

export default class BureauReportRetry extends BaseCommand {
  public static commandName = 'retry:bureau-report';

  public static description = 'Retry for fetching bureau report which failed in the last attempt';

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

    const [{ count }] = await BureauReportQueueLog.query()
      .pojo<CountType>()
      .count('*')
      .where({ error: true })
      .andWhereRaw(`retry_count <= 5`);

    const loopSize = Math.ceil(count / batchSize);
    for (let index = 0; index < loopSize; index++) {
      const errorLogs = await BureauReportQueueLog.query()
        .pojo<{ id: number; retryCount: number }>()
        .select({ id: 'id', retryCount: 'retry_count' })
        .where({ error: true })
        .andWhereRaw(`retry_count <= 5`)
        .offset(index * batchSize)
        .limit(batchSize);

      for (const [entry, errorLog] of errorLogs.entries()) {
        await BureauReportQueue.retry({ bureauReportLogId: errorLog.id });
        await BureauReportQueueLog.updateOneBy({ id: errorLog.id }, { retryCount: errorLog.retryCount + 1 });
        this.logger.logUpdate(`RETRY PROGRESS: ${Utils.getProgressBar(index * batchSize + entry + 1, count)}`);
      }
    }
    this.logger.info('PROCESS STOPPED!!!');
  }
}
