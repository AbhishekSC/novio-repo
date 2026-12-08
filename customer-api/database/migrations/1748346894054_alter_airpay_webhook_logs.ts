import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import PaymentWebhookLog from 'App/Models/PaymentWebhookLog';

export default class AlterAirpayWebhooklogs extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(PaymentWebhookLog.table, (table) => {
      table.string(PaymentWebhookLog.columnName('orderId')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(PaymentWebhookLog.table, (table) => {
      table.dropColumn(PaymentWebhookLog.columnName('orderId'));
    });
  }
}
