import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import { DateTime } from 'luxon';
import KafkaConsumerRetry from 'App/Models/KafkaConsumerRetry';
import KafkaConsumerRetryProducer from 'App/Kafka/Producers/KafkaConsumerRetryProducer';
import KafkaRetryService, { KAFKA_RETRY_MAX_ATTEMPTS } from 'App/Kafka/KafkaRetryService';
import Utils from 'App/Utils/Utils';

export default class KafkaConsumerRetryCommand extends BaseCommand {
  public static readonly commandName = 'kafka:consumer-retry';

  public static readonly description = 'Republish due Kafka consumer failures from the retry table';

  public static readonly settings = {
    loadApp: true,
    stayAlive: false,
  };

  @flags.number({ description: 'Pass specific retry row id to process' })
  public rowId: number;

  public async run(): Promise<void> {
    this.logger.info('Kafka Consumer Retry: STARTED');

    const rows = await KafkaConsumerRetry.query()
      .where(KafkaConsumerRetry.columnName('error'), true)
      .where(KafkaConsumerRetry.columnName('nextRetryAt'), '<=', DateTime.local().toSQL())
      .if(this.rowId, (ifQuery) => {
        ifQuery.where('id', this.rowId);
      })
      .where(KafkaConsumerRetry.columnName('retryCount'), '<', KAFKA_RETRY_MAX_ATTEMPTS);

    this.logger.info(`Found ${rows.length} rows to retry`);

    for (const row of rows) {
      const retryCount = row.retryCount + 1;
      try {
        const payload = {
          ...row.payload,
          retryCount: retryCount,
          meta: row?.meta,
        };
        await KafkaConsumerRetryProducer.republish(row.topic, payload);
        await KafkaConsumerRetry.deleteBy({ id: row.id });
      } catch (error) {
        const errorDetail = Utils.collectionToString(error as Record<string, unknown>);
        const nextRetryAt = KafkaRetryService.nextRetryAt(retryCount);
        const errorDetails = KafkaRetryService.buildRetryMeta(errorDetail, row?.meta, row.retryCount);

        await KafkaConsumerRetry.validateUpdate(row.id, {
          retryCount,
          nextRetryAt,
          errorDetails: {
            message: errorDetail,
          },
          meta: errorDetails,
        });
        this.logger.error(`Failed to republish retry id: ${row.id} — ${error?.message || error}`);
      }
    }

    this.logger.info('Kafka Consumer Retry: COMPLETED');
  }
}
