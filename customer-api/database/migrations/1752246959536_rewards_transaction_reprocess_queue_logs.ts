import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import RewardsTransactionReprocessQueueLog from 'App/Models/RewardsTransactionReprocessQueueLog';

export default class CreateRewardsTransactionReprocessQueueLog extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(RewardsTransactionReprocessQueueLog.table, (table) => {
      table.bigInteger(RewardsTransactionReprocessQueueLog.columnName('id')).primary();
      table.bigInteger(RewardsTransactionReprocessQueueLog.columnName('customerId')).notNullable().index();
      table.string(RewardsTransactionReprocessQueueLog.columnName('voucherId')).notNullable().index();
      table.bigInteger(RewardsTransactionReprocessQueueLog.columnName('transactionId')).notNullable().index();
      table.boolean(RewardsTransactionReprocessQueueLog.columnName('processed')).defaultTo(false);
      table.jsonb(RewardsTransactionReprocessQueueLog.columnName('errorDetails'));
      table.jsonb(RewardsTransactionReprocessQueueLog.columnName('meta'));
      table.boolean(RewardsTransactionReprocessQueueLog.columnName('error')).defaultTo(false).index();
      table.dateTime(RewardsTransactionReprocessQueueLog.columnName('processedAt'));
      table.dateTime(RewardsTransactionReprocessQueueLog.columnName('errorAt'));

      table.dateTime(RewardsTransactionReprocessQueueLog.columnName('createdAt')).index();
      table.dateTime(RewardsTransactionReprocessQueueLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(RewardsTransactionReprocessQueueLog.table);
  }
}
