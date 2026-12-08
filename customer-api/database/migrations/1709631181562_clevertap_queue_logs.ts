import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CleverTapQueueLog from 'App/Models/CleverTapQueueLog';

export default class ClevertapQueueLogs extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(CleverTapQueueLog.table, (table) => {
      table.bigInteger(CleverTapQueueLog.columnName('id')).primary();
      table.string(CleverTapQueueLog.columnName('step')).index();
      table.jsonb(CleverTapQueueLog.columnName('params'));
      table.boolean(CleverTapQueueLog.columnName('sent')).defaultTo(false);
      table.timestamp(CleverTapQueueLog.columnName('sentAt'));
      table.text(CleverTapQueueLog.columnName('responseRaw'));
      table.jsonb(CleverTapQueueLog.columnName('response'));
      table.boolean(CleverTapQueueLog.columnName('error')).defaultTo(false);
      table.timestamp(CleverTapQueueLog.columnName('errorAt'));
      table.text(CleverTapQueueLog.columnName('errorDetails'));
      table.integer(CleverTapQueueLog.columnName('retryCount'));
      table.timestamp(CleverTapQueueLog.columnName('createdAt'));
      table.timestamp(CleverTapQueueLog.columnName('updatedAt'));
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(CleverTapQueueLog.table);
  }
}
