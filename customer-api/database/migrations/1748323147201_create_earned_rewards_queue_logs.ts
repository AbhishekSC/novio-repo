import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import EarnedRewardsQueueLog from 'App/Models/EarnedRewardsQueueLog';

export default class CreateEarnedRewardsQueueLogs extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(EarnedRewardsQueueLog.table, (table) => {
      table.bigInteger(EarnedRewardsQueueLog.columnName('id')).primary();
      table.bigInteger(EarnedRewardsQueueLog.columnName('customerId')).index();
      table.bigInteger(EarnedRewardsQueueLog.columnName('rewardTransactionId')).index();
      table.bigInteger(EarnedRewardsQueueLog.columnName('sourceRewardsQueueLogId')).index();
      table.string(EarnedRewardsQueueLog.columnName('source')).notNullable().index();
      table.jsonb(EarnedRewardsQueueLog.columnName('payload'));
      table.date(EarnedRewardsQueueLog.columnName('rewardsEarnedDate')).notNullable().index();
      table.boolean(EarnedRewardsQueueLog.columnName('processed')).defaultTo(false);
      table.timestamp(EarnedRewardsQueueLog.columnName('processedAt'));
      table.boolean(EarnedRewardsQueueLog.columnName('error')).defaultTo(false).index();
      table.timestamp(EarnedRewardsQueueLog.columnName('errorAt'));
      table.jsonb(EarnedRewardsQueueLog.columnName('errorDetails'));
      table.integer(EarnedRewardsQueueLog.columnName('retryCount')).defaultTo(0).index();

      table.timestamp(EarnedRewardsQueueLog.columnName('createdAt')).index();
      table.timestamp(EarnedRewardsQueueLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(EarnedRewardsQueueLog.table);
  }
}
