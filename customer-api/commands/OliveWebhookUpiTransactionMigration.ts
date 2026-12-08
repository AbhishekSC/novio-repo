import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import OliveUpiWebhookLog from 'App/Models/OliveUpiWebhookLog';
import UpiTransactionService from 'App/Services/UpiTransactionService';
import Utils from 'App/Utils/Utils';

import { CountType } from 'Contracts/types/Core';
import { DateTime } from 'luxon';

export default class OliveWebhookUpiTransactionMigration extends BaseCommand {
  public static commandName = 'olive:webhook-upi-transaction-migration';

  public static description = 'Backfill UPI transactions from olive webhook logs';

  @flags.number({ description: 'Manually change the batch size of the log entries' })
  public batchSize: number;

  @flags.string({ description: 'From date (YYYY-MM-DD)' })
  public from: string;

  @flags.string({ description: 'To date (YYYY-MM-DD)' })
  public to: string;

  @flags.number({ description: 'Olive webhook log id' })
  public oliveUpiWebhookLogId: number;

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  public async run(): Promise<void> {
    this.logger.info(`PROCESS STARTED!!! ${DateTime.now().toISO()}`);
    const batchSize = Number(this.batchSize ?? 1000);

    const [{ count }] = await this.getBaseQuery().pojo<CountType>().count('* as count');
    if (!count) {
      this.logger.info('No records found to process');
      this.logger.info(`PROCESS STOPPED!!! ${DateTime.now().toISO()}`);
      return;
    }

    const loopSize = Math.ceil(count / batchSize);
    for (let index = 0; index < loopSize; index++) {
      const logs = (await this.getBaseQuery()
        .orderBy(OliveUpiWebhookLog.queryColumn('createdAt'), 'asc')
        .offset(index * batchSize)
        .limit(batchSize)) as OliveUpiWebhookLog[];

      for (const [entry, oliveUpiWebhookLog] of logs.entries()) {
        try {
          const response = oliveUpiWebhookLog.response;
          const customerId = oliveUpiWebhookLog.customerId;
          if (!customerId) {
            continue;
          }
          await UpiTransactionService.storeFromWebhookLog({
            oliveUpiWebhookLog,
            response,
            url: oliveUpiWebhookLog.url || '',
            customerId,
          });
          await OliveUpiWebhookLog.validateUpdate(oliveUpiWebhookLog.id, {
            isTransactionProcessed: true,
          });
        } catch (error) {
          this.logger.error(`Error processing log ID ${oliveUpiWebhookLog.id}: ${error}`);
        }
        this.logger.logUpdate(`RETRY PROGRESS: ${Utils.getProgressBar(index * batchSize + entry + 1, count)}`);
      }
    }

    this.logger.info(`PROCESS STOPPED!!! ${DateTime.now().toISO()}`);
  }

  private getBaseQuery(): ReturnType<typeof OliveUpiWebhookLog.query> {
    return OliveUpiWebhookLog.query()
      .where(OliveUpiWebhookLog.queryColumn('isTransactionProcessed'), false)
      .andWhereNotNull(OliveUpiWebhookLog.queryColumn('response'))
      .if(this.from, (query) => {
        query.where(OliveUpiWebhookLog.queryColumn('createdAt'), '>=', `${this.from} 00:00:00`);
      })
      .if(this.to, (query) => {
        query.where(OliveUpiWebhookLog.queryColumn('createdAt'), '<=', `${this.to} 23:59:59`);
      })
      .if(this.oliveUpiWebhookLogId, (query) => {
        query.where(OliveUpiWebhookLog.queryColumn('id'), this.oliveUpiWebhookLogId);
      });
  }
}
