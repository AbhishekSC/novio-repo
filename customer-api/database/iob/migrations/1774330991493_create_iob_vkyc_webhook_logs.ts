import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import IobVkycWebhookLog from 'App/Models/IobVkycWebhookLog';

export default class CreateIobVkycWebhookLogs extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(IobVkycWebhookLog.table, (table) => {
      table.bigInteger(IobVkycWebhookLog.columnName('id')).primary();
      table.bigInteger(IobVkycWebhookLog.columnName('customerId')).index();
      table.bigInteger(IobVkycWebhookLog.columnName('iobCustomerDetailId')).index();
      table.jsonb(IobVkycWebhookLog.columnName('encryptedWebhookPayload'));
      table.jsonb(IobVkycWebhookLog.columnName('decryptedData'));
      table.boolean(IobVkycWebhookLog.columnName('error')).defaultTo(false).index();
      table.text(IobVkycWebhookLog.columnName('errorDetails'));
      table.boolean(IobVkycWebhookLog.columnName('processed')).defaultTo(false).index();
      table.integer(IobVkycWebhookLog.columnName('retryCount')).defaultTo(0);
      table.dateTime(IobVkycWebhookLog.columnName('processedAt'));

      table.dateTime(IobVkycWebhookLog.columnName('createdAt')).index();
      table.dateTime(IobVkycWebhookLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(IobVkycWebhookLog.table);
  }
}
