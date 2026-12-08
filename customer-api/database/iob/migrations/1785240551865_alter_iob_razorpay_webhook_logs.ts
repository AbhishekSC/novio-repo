import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import IobRazorpayWebhookLog from 'App/Models/IobRazorpayWebhookLog';

export default class AlterIobRazorpayWebhookLogs extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(IobRazorpayWebhookLog.table, (table) => {
      table.string(IobRazorpayWebhookLog.columnName('source'), 50);
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(IobRazorpayWebhookLog.table, (table) => {
      table.dropColumn(IobRazorpayWebhookLog.columnName('source'));
    });
  }
}
