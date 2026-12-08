import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import SpenseWebhookLog from 'App/Models/SpenseWebhookLog';

export default class AlterSpenseWebhookAddDecryptedColumn extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(SpenseWebhookLog.table, (table) => {
      table.jsonb(SpenseWebhookLog.columnName('decryptedResponse'));
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(SpenseWebhookLog.table, (table) => {
      table.dropColumn(SpenseWebhookLog.columnName('decryptedResponse'));
    });
  }
}
