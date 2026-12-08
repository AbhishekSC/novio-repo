import { BaseCommand } from '@adonisjs/core/ace';
import type { CommandOptions } from '@adonisjs/core/types/ace';
import { DateTime } from 'luxon';
import { type CountType } from '../contracts/types/core.ts';
import ConsumerRetry from '#models/consumer_retry';
import CommonHelper from '#helpers/common';
import { type NovioCustomerDetailPayloadType } from '#kafkaHandler/novio_customer_detail_consumer';
import NovioCustomerDetailProducer from '#producers/novio_customer_detail_producer';

export default class ConsumerRetryCommand extends BaseCommand {
  static readonly initialRetryDelayInMin = 5; // 5 minutes

  static readonly commandName = 'consumer:retry';

  static readonly description = 'Retry failed Kafka consumer records';

  static readonly options: CommandOptions = {
    startApp: true,
  };

  async run(): Promise<void> {
    this.logger.info('PROCESS STARTED');

    const batchSize = 1000;

    const [{ count }] = (await this.getFailedRetryData({
      countOnly: true,
    })) as CountType[];

    if (!count) {
      this.logger.info('No failed consumer records found');
      return;
    }

    const totalRecords = Number(count);
    const totalPages = Math.ceil(totalRecords / batchSize);

    for (let page = 0; page < totalPages; page++) {
      const offset = page * batchSize;
      const failedRecords = (await this.getFailedRetryData({
        offset,
        limit: batchSize,
      })) as ConsumerRetry[];

      for (const [index, record] of failedRecords.entries()) {
        try {
          await this.retryRecord(record);
        } catch (error) {
          this.logger.error(
            `Failed to retry consumer record with id: ${record.id}. Error: ${error instanceof Error ? error.message : String(error)}`,
          );
        }
        this.logger.logUpdate(`PROGRESS: ${CommonHelper.getProgressBar(index + offset + 1, totalRecords)}`);
      }
    }

    this.logger.info('PROCESS COMPLETED');
  }

  private async getFailedRetryData({
    countOnly,
    offset,
    limit,
  }: {
    countOnly?: boolean;
    offset?: number;
    limit?: number;
  }): Promise<CountType[] | ConsumerRetry[]> {
    const correctDate = DateTime.now().toSQL({ includeOffset: false });
    if (!correctDate) {
      throw new Error('Failed to generate current SQL timestamp');
    }

    const query = ConsumerRetry.query()
      .where(ConsumerRetry.columnName('error'), true)
      .andWhere(ConsumerRetry.columnName('retryCount'), '<=', CommonHelper.NOTIFICATION_MAX_RETRY_COUNT)
      .andWhere((subQuery) => {
        subQuery
          .whereNull(ConsumerRetry.columnName('nextRetryAt'))
          .orWhere(ConsumerRetry.columnName('nextRetryAt'), '<=', correctDate);
      });

    if (countOnly) {
      const result = await query.pojo<CountType>().count('* as count');
      return result as unknown as CountType[];
    }

    return query
      .offset(offset ?? 0)
      .limit(limit ?? 1000)
      .orderBy(ConsumerRetry.columnName('createdAt'), 'asc');
  }

  public async retryRecord(record: ConsumerRetry): Promise<void> {
    const payload = record.payload as unknown as NovioCustomerDetailPayloadType;

    if (!payload?.novioCode) {
      throw new Error(`Consumer retry ${record.id} has no valid payload to retry`);
    }

    const currentRetryCount = (record.retryCount ?? 0) + 1;
    const nextRetryAt = this.getNextRetryTime(currentRetryCount, record.nextRetryAt as unknown as string);

    const retryMessage: NovioCustomerDetailPayloadType = {
      ...payload,
      retryCount: currentRetryCount,
      nextRetryAt: nextRetryAt.toMillis(),
      meta: record.meta,
    };

    await NovioCustomerDetailProducer.send(retryMessage);
    await ConsumerRetry.deleteBy({ id: record.id });
  }

  private getNextRetryTime(retryCount: number, lastRetryAt?: string): DateTime {
    const delay = ConsumerRetryCommand.initialRetryDelayInMin * Math.pow(2, retryCount - 1);
    return lastRetryAt
      ? DateTime.fromISO(lastRetryAt).plus({ minutes: delay })
      : DateTime.now().plus({ minutes: delay });
  }
}
