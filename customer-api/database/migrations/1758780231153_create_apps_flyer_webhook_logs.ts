import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import AppsFlyerWebhookLog from 'App/Models/AppsFlyerWebhookLog';

export default class CreateAppsFlyerWebhookLog extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(AppsFlyerWebhookLog.table, (table) => {
      table.bigInteger(AppsFlyerWebhookLog.columnName('id')).primary();
      table.bigInteger(AppsFlyerWebhookLog.columnName('customerId')).index();
      table.string(AppsFlyerWebhookLog.columnName('lenderId')).index();
      table.jsonb(AppsFlyerWebhookLog.columnName('payload'));
      table.boolean(AppsFlyerWebhookLog.columnName('processed')).defaultTo(false);
      table.timestamp(AppsFlyerWebhookLog.columnName('processedAt'));
      table.boolean(AppsFlyerWebhookLog.columnName('error')).defaultTo(false);
      table.integer(AppsFlyerWebhookLog.columnName('retryCount')).defaultTo(0);
      table.timestamp(AppsFlyerWebhookLog.columnName('errorAt'));
      table.text(AppsFlyerWebhookLog.columnName('errorDetails'));
      table.string(AppsFlyerWebhookLog.columnName('remark'));

      table.timestamp(AppsFlyerWebhookLog.columnName('createdAt')).index();
      table.timestamp(AppsFlyerWebhookLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(AppsFlyerWebhookLog.table);
  }
}
