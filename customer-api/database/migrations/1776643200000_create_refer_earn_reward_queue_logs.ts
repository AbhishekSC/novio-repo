import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import ReferEarnRewardQueueLog from 'App/Models/ReferEarnRewardQueueLog';

export default class CreateReferEarnRewardQueueLogs extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(ReferEarnRewardQueueLog.table, (table) => {
      table.bigInteger(ReferEarnRewardQueueLog.columnName('id')).primary();
      table.bigInteger(ReferEarnRewardQueueLog.columnName('documentId')).notNullable().index();
      table.bigInteger(ReferEarnRewardQueueLog.columnName('adminId')).notNullable().index();

      table.boolean(ReferEarnRewardQueueLog.columnName('success')).defaultTo(false);
      table.boolean(ReferEarnRewardQueueLog.columnName('isCompleted')).defaultTo(false);
      table.boolean(ReferEarnRewardQueueLog.columnName('error')).defaultTo(false);
      table.dateTime(ReferEarnRewardQueueLog.columnName('errorAt')).nullable().index();
      table.text(ReferEarnRewardQueueLog.columnName('errorDetails')).nullable();

      table.dateTime(ReferEarnRewardQueueLog.columnName('createdAt')).index();
      table.dateTime(ReferEarnRewardQueueLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(ReferEarnRewardQueueLog.table);
  }
}
