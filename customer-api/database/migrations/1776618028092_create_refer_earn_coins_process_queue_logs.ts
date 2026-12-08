import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import ReferEarnCoinsProcessQueueLog from 'App/Models/ReferEarnCoinsProcessQueueLog';

export default class CreateReferEarnCoinsProcessQueueLogs extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(ReferEarnCoinsProcessQueueLog.table, (table) => {
      table.bigInteger(ReferEarnCoinsProcessQueueLog.columnName('id')).primary();
      table.bigInteger(ReferEarnCoinsProcessQueueLog.columnName('customerId')).notNullable().index();
      table.bigInteger(ReferEarnCoinsProcessQueueLog.columnName('referralEarnTransactionId')).notNullable().index();
      table.boolean(ReferEarnCoinsProcessQueueLog.columnName('processed')).notNullable().defaultTo(false).index();
      table.dateTime(ReferEarnCoinsProcessQueueLog.columnName('processedAt')).nullable();
      table.boolean(ReferEarnCoinsProcessQueueLog.columnName('error')).notNullable().defaultTo(false).index();
      table.dateTime(ReferEarnCoinsProcessQueueLog.columnName('errorAt')).nullable();
      table.text(ReferEarnCoinsProcessQueueLog.columnName('errorDetails')).nullable();
      table.integer(ReferEarnCoinsProcessQueueLog.columnName('retryCount')).notNullable().defaultTo(0).index();
      table.jsonb(ReferEarnCoinsProcessQueueLog.columnName('params')).nullable();
      table.text(ReferEarnCoinsProcessQueueLog.columnName('remarks')).nullable();
      table.dateTime(ReferEarnCoinsProcessQueueLog.columnName('createdAt')).index();
      table.dateTime(ReferEarnCoinsProcessQueueLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(ReferEarnCoinsProcessQueueLog.table);
  }
}
