import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import OliveUpiWebhookLog from 'App/Models/OliveUpiWebhookLog';

export default class AlterAlterOliveUpiWebhookLogAddUrlColumn extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(OliveUpiWebhookLog.table, (table) => {
      table.string(OliveUpiWebhookLog.columnName('url'), 150).nullable();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(OliveUpiWebhookLog.table, (table) => {
      table.dropColumn(OliveUpiWebhookLog.columnName('url'));
    });
  }
}
