import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import IobRazorpayWebhookLog from 'App/Models/IobRazorpayWebhookLog';

export default class AlterIobRazorpayWebhookLogsAddCustomerId extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(IobRazorpayWebhookLog.table, (table) => {
      table.bigInteger(IobRazorpayWebhookLog.columnName('customerId')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(IobRazorpayWebhookLog.table, (table) => {
      table.dropColumn(IobRazorpayWebhookLog.columnName('customerId'));
    });
  }
}
