import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import MtuzoQueueLog from 'App/Models/MtuzoQueueLog';

export default class CreateMtuzoQueueLogs extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(MtuzoQueueLog.table, (table) => {
      table.string(MtuzoQueueLog.columnName('id'), 50).primary();
      table.jsonb(MtuzoQueueLog.columnName('params')).notNullable();
      table.boolean(MtuzoQueueLog.columnName('processed')).defaultTo(false).index();
      table.dateTime(MtuzoQueueLog.columnName('processedAt'));
      table.boolean(MtuzoQueueLog.columnName('error')).defaultTo(false).index();
      table.dateTime(MtuzoQueueLog.columnName('errorAt'));
      table.string(MtuzoQueueLog.columnName('errorDetails'));
      table.integer(MtuzoQueueLog.columnName('retryCount')).index();

      table.dateTime(MtuzoQueueLog.columnName('createdAt')).index();
      table.dateTime(MtuzoQueueLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(MtuzoQueueLog.table);
  }
}
