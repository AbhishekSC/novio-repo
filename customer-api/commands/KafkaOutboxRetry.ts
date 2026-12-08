import { BaseCommand } from '@adonisjs/core/build/standalone';
import { DateTime } from 'luxon';
import KafkaOutboxEvent from 'App/Models/KafkaOutboxEvent';
import KafkaOutboxService from 'App/Services/KafkaOutboxService';
import Utils from 'App/Utils/Utils';
import { CountType } from 'Contracts/types/Core';

const MAX_RETRY_COUNT = 10;
const STALE_UNPUBLISHED_MINUTES = 5;

// Sweeps rows the transactional outbox left unpublished — either explicitly
// errored (KafkaOutboxService.tryPublish caught a failure) or simply never
// attempted (the process crashed between commit and the post-commit publish
// attempt) — and retries them. Safe to run repeatedly: the downstream
// consumer (reward-service's voucher_assignment_trigger_handler) is already
// idempotent against redelivery, per its own status-guard.
export default class KafkaOutboxRetry extends BaseCommand {
  public static commandName = 'kafka:outbox-retry';

  public static description = 'Retry unpublished/errored transactional-outbox Kafka events';

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  public async run(): Promise<void> {
    this.logger.info('PROCESS STARTED!!!');
    const batchSize = 500;
    const staleThreshold = DateTime.now().minus({ minutes: STALE_UNPUBLISHED_MINUTES });

    try {
      const [{ count }] = await KafkaOutboxEvent.query()
        .pojo<CountType>()
        .count('id')
        .where((query) => {
          query.where({ error: true }).orWhere((subQuery) => {
            subQuery.where({ published: false, error: false }).andWhere('createdAt', '<', staleThreshold.toSQL());
          });
        })
        .andWhere('retryCount', '<', MAX_RETRY_COUNT);

      const loopSize = Math.ceil(count / batchSize);

      for (let index = 0; index < loopSize; index++) {
        const offset = index * batchSize;

        const rows = await KafkaOutboxEvent.query()
          .where((query) => {
            query.where({ error: true }).orWhere((subQuery) => {
              subQuery.where({ published: false, error: false }).andWhere('createdAt', '<', staleThreshold.toSQL());
            });
          })
          .andWhere('retryCount', '<', MAX_RETRY_COUNT)
          .orderBy(KafkaOutboxEvent.queryColumn('createdAt'))
          .offset(offset)
          .limit(batchSize);

        for (const [entry, row] of rows.entries()) {
          await KafkaOutboxService.tryPublish(row);
          this.logger.logUpdate(`PROGRESS: ${Utils.getProgressBar(index * batchSize + entry + 1, count)}`);
        }
      }
    } catch (error) {
      this.logger.error(error);
    }
    this.logger.info('PROCESS STOPPED!!!');
  }
}
