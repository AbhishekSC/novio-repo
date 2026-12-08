import { type CountType } from '#types/notification';
import { BaseCommand } from '@adonisjs/core/ace';
import type { CommandOptions } from '@adonisjs/core/types/ace';
import UpiWebhookLog from '#models/upi_webhook_log';
import UpiWebhookProducer from '#producers/upi_webhook_producer';
import CommonHelper from '#helpers/common';
import { DateTime } from 'luxon';

export default class UpiWebhookRetry extends BaseCommand {
  static readonly commandName = 'upi:webhook-retry';

  static readonly description = 'Retry UPI webhook requests that failed previously';

  static readonly options: CommandOptions = {
    startApp: true,
  };

  async run(): Promise<void> {
    const batchSize = 500;
    this.logger.info('PROCESSING STARTED');

    const [{ count }] = (await this.getWebhookRetryData({ countOnly: true })) as CountType[];
    if (count === 0) {
      this.logger.info('No failed webhook requests found for retry');
      process.exit(0);
    }

    const totalBatches = Math.ceil(count / batchSize);
    for (let batch = 0; batch < totalBatches; batch++) {
      const offset = batch * batchSize;
      const webhookLogs = (await this.getWebhookRetryData({
        offset,
        limit: batchSize,
      })) as UpiWebhookLog[];
      for (const [index, webhookLog] of webhookLogs.entries()) {
        try {
          await UpiWebhookProducer.send({ id: webhookLog.id });
          await UpiWebhookLog.validateUpdate(webhookLog.id, {
            retryCount: webhookLog.retryCount + 1,
          });
        } catch (error) {
          this.logger.error(
            `Failed to retry notification with id: ${webhookLog.id}. Error: ${error instanceof Error ? error.message : String(error)}`,
          );
        }
        this.logger.logUpdate(`PROGRESS: ${CommonHelper.getProgressBar(index + offset + 1, count)}`);
      }
    }

    this.logger.info('PROCESSING COMPLETED');
    process.exit(0);
  }

  private async getWebhookRetryData({
    countOnly,
    offset,
    limit,
  }: {
    countOnly?: boolean;
    offset?: number;
    limit?: number;
  }): Promise<CountType[] | UpiWebhookLog[]> {
    const currentDate = DateTime.now();
    const fiveDaysAgo = currentDate.minus({ days: 5 }).toJSDate();

    const query = UpiWebhookLog.query()
      .where(UpiWebhookLog.columnName('processed'), false)
      .andWhereBetween(UpiWebhookLog.columnName('createdAt'), [
        fiveDaysAgo,
        currentDate.minus({ minutes: 5 }).toJSDate(),
      ])
      .andWhere(UpiWebhookLog.columnName('retryCount'), '<', 10);

    if (countOnly) {
      const count = await query.pojo<CountType>().count('* as count');
      return count;
    }
    return await query.offset(offset || 0).limit(limit || 10);
  }
}
