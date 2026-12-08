import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import ReferEarnPayoutProcessQueueLog from 'App/Models/ReferEarnPayoutProcessQueueLog.ts';

export default class CreateReferEarnPayoutProcessQueueLogs extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(ReferEarnPayoutProcessQueueLog.table, (table) => {
      table.bigInteger(ReferEarnPayoutProcessQueueLog.columnName('id')).primary();
      table.bigInteger(ReferEarnPayoutProcessQueueLog.columnName('referralRewardTransactionId')).index();
      table.bigInteger(ReferEarnPayoutProcessQueueLog.columnName('referEarnRowId')).notNullable().index();
      table.boolean(ReferEarnPayoutProcessQueueLog.columnName('processed')).notNullable().defaultTo(false).index();
      table.timestamp(ReferEarnPayoutProcessQueueLog.columnName('processedAt')).nullable();
      table.boolean(ReferEarnPayoutProcessQueueLog.columnName('error')).notNullable().defaultTo(false).index();
      table.timestamp(ReferEarnPayoutProcessQueueLog.columnName('errorAt')).nullable();
      table.text(ReferEarnPayoutProcessQueueLog.columnName('errorDetails')).nullable();
      table.text(ReferEarnPayoutProcessQueueLog.columnName('remark')).nullable();
      table.integer(ReferEarnPayoutProcessQueueLog.columnName('retryCount')).notNullable().defaultTo(0).index();
      table.timestamp(ReferEarnPayoutProcessQueueLog.columnName('createdAt')).index();
      table.timestamp(ReferEarnPayoutProcessQueueLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(ReferEarnPayoutProcessQueueLog.table);
  }
}
