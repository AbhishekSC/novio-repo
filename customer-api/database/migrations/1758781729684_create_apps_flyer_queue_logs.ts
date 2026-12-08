import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import AppsFlyerQueueLog from 'App/Models/AppsFlyerQueueLog';

export default class CreateAppsFlyerQueueLogs extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(AppsFlyerQueueLog.table, (table) => {
      table.bigInteger(AppsFlyerQueueLog.columnName('id')).primary();
      table.bigInteger(AppsFlyerQueueLog.columnName('customerId')).index();
      table.string(AppsFlyerQueueLog.columnName('lenderId')).index();
      table.string(AppsFlyerQueueLog.columnName('step')).index();
      table.jsonb(AppsFlyerQueueLog.columnName('params'));
      table.boolean(AppsFlyerQueueLog.columnName('sent')).defaultTo(false);
      table.timestamp(AppsFlyerQueueLog.columnName('sentAt'));
      table.string(AppsFlyerQueueLog.columnName('remark'));
      table.boolean(AppsFlyerQueueLog.columnName('error')).defaultTo(false);
      table.timestamp(AppsFlyerQueueLog.columnName('errorAt'));
      table.text(AppsFlyerQueueLog.columnName('errorDetails'));
      table.integer(AppsFlyerQueueLog.columnName(`retryCount`));
      table.timestamp(AppsFlyerQueueLog.columnName('createdAt')).index();
      table.timestamp(AppsFlyerQueueLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(AppsFlyerQueueLog.table);
  }
}
