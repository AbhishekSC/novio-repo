import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import SbmUserRetentionBatchUpdateRow, { ErrorTypeEnum } from 'App/Models/SbmUserRetentionBatchUpdateRow';
import SbmUserRetentionRetryQueue from 'App/Queues/SbmUserRetentionRetryQueue';

const MAX_RETRY_COUNT = 10;

export default class SbmUserRetentionRetry extends BaseCommand {
  public static commandName = 'sbm-user-retention:retry';

  public static description = 'Retry failed SBM user retention rows';

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  @flags.number({ description: 'Pass specific row id to process' })
  public rowId: number;

  public async run(): Promise<void> {
    this.logger.info('SBM User Retention Retry: STARTED');

    const rows = await SbmUserRetentionBatchUpdateRow.query()
      .where('error', true)
      .where('errorType', ErrorTypeEnum.API_ERROR)
      .if(this.rowId, (ifQuery) => {
        ifQuery.where('id', this.rowId);
      })
      .where('retryCount', '<', MAX_RETRY_COUNT);

    this.logger.info(`Found ${rows.length} rows to retry`);

    for (const row of rows) {
      try {
        await SbmUserRetentionRetryQueue.send(row.id);
        this.logger.info(`Queued batchUpdateRowId: ${row.id}`);
      } catch (error) {
        this.logger.error(`Failed to queue batchUpdateRowId: ${row.id} — ${error?.message || error}`);
      }
    }

    this.logger.info('SBM User Retention Retry: COMPLETED');
  }
}
