import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import SbmUserRetentionQueueLog from 'App/Models/SbmUserRetentionQueueLog';

export default class CreateSbmUserRetentionQueueLogs extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(SbmUserRetentionQueueLog.table, (table) => {
      table.bigInteger(SbmUserRetentionQueueLog.columnName('id')).primary();
      table.bigInteger(SbmUserRetentionQueueLog.columnName('documentId')).notNullable().index();
      table.bigInteger(SbmUserRetentionQueueLog.columnName('adminId')).notNullable().index();
      table.boolean(SbmUserRetentionQueueLog.columnName('success')).defaultTo(false);
      table.boolean(SbmUserRetentionQueueLog.columnName('isCompleted')).defaultTo(false);
      table.boolean(SbmUserRetentionQueueLog.columnName('error')).defaultTo(false);
      table.dateTime(SbmUserRetentionQueueLog.columnName('errorAt'));
      table.text(SbmUserRetentionQueueLog.columnName('errorDetails'));
      table.dateTime(SbmUserRetentionQueueLog.columnName('createdAt')).index();
      table.dateTime(SbmUserRetentionQueueLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(SbmUserRetentionQueueLog.table);
  }
}
