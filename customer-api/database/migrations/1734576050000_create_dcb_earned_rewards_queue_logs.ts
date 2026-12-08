import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import DcbEarnedRewardsQueueLog from 'App/Models/DcbEarnedRewardsQueueLog';

export default class CreateDcbEarnedRewardsQueueLogs extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(DcbEarnedRewardsQueueLog.table, (table) => {
      table.bigInteger(DcbEarnedRewardsQueueLog.columnName('id')).primary();
      table.bigInteger(DcbEarnedRewardsQueueLog.columnName('documentId')).unsigned().notNullable().index();
      table.bigInteger(DcbEarnedRewardsQueueLog.columnName('fileLogId')).unsigned().nullable().index();
      table.date(DcbEarnedRewardsQueueLog.columnName('reportingDate')).notNullable().index();
      table.string(DcbEarnedRewardsQueueLog.columnName('fileName'), 255);
      table.string(DcbEarnedRewardsQueueLog.columnName('status'), 50).notNullable().index();
      table.integer(DcbEarnedRewardsQueueLog.columnName('totalRecords')).defaultTo(0);
      table.integer(DcbEarnedRewardsQueueLog.columnName('processedRecords')).defaultTo(0);
      table.integer(DcbEarnedRewardsQueueLog.columnName('failedRecords')).defaultTo(0);
      table.boolean(DcbEarnedRewardsQueueLog.columnName('processed')).defaultTo(false).index();
      table.dateTime(DcbEarnedRewardsQueueLog.columnName('processedAt')).nullable();
      table.boolean(DcbEarnedRewardsQueueLog.columnName('error')).defaultTo(false).index();
      table.dateTime(DcbEarnedRewardsQueueLog.columnName('errorAt')).nullable();
      table.text(DcbEarnedRewardsQueueLog.columnName('errorDetails')).nullable();

      table.dateTime(DcbEarnedRewardsQueueLog.columnName('createdAt')).index();
      table.dateTime(DcbEarnedRewardsQueueLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(DcbEarnedRewardsQueueLog.table);
  }
}
