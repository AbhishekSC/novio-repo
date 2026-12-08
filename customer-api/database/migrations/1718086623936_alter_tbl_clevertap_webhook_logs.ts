import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CleverTapWebhookLog from 'App/Models/CleverTapWebhookLog';

export default class AlterClevertapWebhookLog extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(CleverTapWebhookLog.table, (table) => {
      table.string(CleverTapWebhookLog.columnName('errorDetails'));
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(CleverTapWebhookLog.table, (table) => {
      table.dropColumn(CleverTapWebhookLog.columnName('errorDetails'));
    });
  }
}
