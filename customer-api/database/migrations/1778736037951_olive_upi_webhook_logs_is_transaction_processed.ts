import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import OliveUpiWebhookLog from 'App/Models/OliveUpiWebhookLog';

export default class AlterOliveUpiWebhookLogsIsTransactionProcessed extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(OliveUpiWebhookLog.table, (table) => {
      table.boolean(OliveUpiWebhookLog.columnName('isTransactionProcessed')).defaultTo(false);
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(OliveUpiWebhookLog.table, (table) => {
      table.dropColumn(OliveUpiWebhookLog.columnName('isTransactionProcessed'));
    });
  }
}
