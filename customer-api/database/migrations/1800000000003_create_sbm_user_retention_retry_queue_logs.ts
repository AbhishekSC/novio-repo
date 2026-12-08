import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import SbmUserRetentionRetryQueueLog from 'App/Models/SbmUserRetentionRetryQueueLog';

export default class CreateSbmUserRetentionRetryQueueLogs extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(SbmUserRetentionRetryQueueLog.table, (table) => {
      table.bigInteger(SbmUserRetentionRetryQueueLog.columnName('id')).primary();
      table.bigInteger(SbmUserRetentionRetryQueueLog.columnName('batchUpdateRowId')).notNullable().index();
      table.boolean(SbmUserRetentionRetryQueueLog.columnName('success')).defaultTo(false);
      table.boolean(SbmUserRetentionRetryQueueLog.columnName('error')).defaultTo(false);
      table.dateTime(SbmUserRetentionRetryQueueLog.columnName('errorAt')).nullable();
      table.text(SbmUserRetentionRetryQueueLog.columnName('errorDetails')).nullable();
      table.dateTime(SbmUserRetentionRetryQueueLog.columnName('createdAt')).index();
      table.dateTime(SbmUserRetentionRetryQueueLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(SbmUserRetentionRetryQueueLog.table);
  }
}
