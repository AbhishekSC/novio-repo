import { BaseCommand, Kernel, flags } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';
import ExternalPartnerApiQueueLog from 'App/Models/ExternalPartnerApiQueueLog';
import ExternalPartnerApiQueue from 'App/Queues/ExternalPartnerApiQueue';
import Utils from 'App/Utils/Utils';
import { CountType } from 'Contracts/types/Core';
import { DateTime } from 'luxon';

export default class ExternalPartnerApiRetryEvent extends BaseCommand {
  public static commandName = 'external-partner:retry';

  public static description = 'Retry failed External Partner events';

  @flags.number({ description: 'Manually change the batch size of the log entries' })
  public batchSize: string;

  @flags.string({ description: 'From Date' })
  public from: string;

  @flags.string({ description: 'To Date' })
  public to: string;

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

    let startDate = DateTime.now().minus({ days: 1 }).startOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
    let endDate = DateTime.now().minus({ days: 1 }).endOf('day').toFormat('yyyy-MM-dd HH:mm:ss');

    if (this.from) {
      startDate = DateTime.fromFormat(this.from, 'yyyy-MM-dd').startOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
    }

    if (this.to) {
      endDate = DateTime.fromFormat(this.to, 'yyyy-MM-dd').endOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
    }

    const [{ count }] = await ExternalPartnerApiQueueLog.query()
      .pojo<CountType>()
      .count('*')
      .where(ExternalPartnerApiQueueLog.queryColumn('error'), true)
      .where(ExternalPartnerApiQueueLog.queryColumn('processed'), false)
      .andWhereRaw(`${ExternalPartnerApiQueueLog.queryColumn('retryCount')} <= 10`)
      .andWhereBetween(ExternalPartnerApiQueueLog.queryColumn('createdAt'), [startDate, endDate]);

    const loopSize = Math.ceil(count / batchSize);
    for (let index = 0; index < loopSize; index++) {
      const errorLogs = await ExternalPartnerApiQueueLog.query()
        .pojo<{ id: number; retryCount: number }>()
        .select({ id: 'id', retryCount: 'retry_count' })
        .where(ExternalPartnerApiQueueLog.queryColumn('error'), true)
        .where(ExternalPartnerApiQueueLog.queryColumn('processed'), false)
        .andWhereRaw(`${ExternalPartnerApiQueueLog.queryColumn('retryCount')} <= 10`)
        .andWhereBetween(ExternalPartnerApiQueueLog.queryColumn('createdAt'), [startDate, endDate])
        .orderBy(ExternalPartnerApiQueueLog.queryColumn('createdAt'))
        .offset(index * batchSize)
        .limit(batchSize);

      for (const [entry, errorLog] of errorLogs.entries()) {
        await ExternalPartnerApiQueue.retry({ externalPartnerApiQueueLogId: errorLog.id });

        await ExternalPartnerApiQueueLog.validateUpdate(errorLog.id, {
          retryCount: errorLog.retryCount + 1,
        });

        this.logger.logUpdate(`RETRY PROGRESS: ${Utils.getProgressBar(index * batchSize + entry + 1, count)}`);
      }
    }
    this.logger.info('PROCESS STOPPED!!!');
  }
}
