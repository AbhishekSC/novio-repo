import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import IobCustomerDetail from 'App/Models/IobCustomerDetail';
import IobRazorpayOrder from 'App/Models/IobRazorpayOrder';
import IobRazorpayPayment from 'App/Models/IobRazorpayPayment';
import IobRazorpayWebhookLog from 'App/Models/IobRazorpayWebhookLog';

export default class RazorpayWebhookLogs extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(IobRazorpayWebhookLog.table, (table) => {
      table.bigInteger(IobRazorpayWebhookLog.columnName('id')).primary();
      table.string(IobRazorpayWebhookLog.columnName('razorpayEventId'), 100).unique();
      table
        .bigInteger(IobRazorpayWebhookLog.columnName('iobRazorpayPaymentId'))
        .references('id')
        .inTable(IobRazorpayPayment.table)
        .index()
        .onDelete('CASCADE');
      table
        .bigInteger(IobRazorpayWebhookLog.columnName('iobRazorpayOrderId'))
        .references('id')
        .inTable(IobRazorpayOrder.table)
        .index()
        .onDelete('CASCADE');
      table
        .bigInteger(IobRazorpayWebhookLog.columnName('iobCustomerDetailId'))
        .references('id')
        .inTable(IobCustomerDetail.table)
        .index()
        .onDelete('CASCADE');
      table.text(IobRazorpayWebhookLog.columnName('webhookBody')).notNullable();
      table.boolean(IobRazorpayWebhookLog.columnName('processed')).index().defaultTo(false);
      table.timestamp(IobRazorpayWebhookLog.columnName('processedAt')).nullable();
      table.boolean(IobRazorpayWebhookLog.columnName('error')).index().defaultTo(false);
      table.text(IobRazorpayWebhookLog.columnName('errorDetails')).nullable();
      table.string(IobRazorpayWebhookLog.columnName('remark'), 100).nullable();
      table.integer(IobRazorpayWebhookLog.columnName('retryCount')).defaultTo(0);

      table.dateTime(IobRazorpayWebhookLog.columnName('createdAt')).index();
      table.dateTime(IobRazorpayWebhookLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(IobRazorpayWebhookLog.table);
  }
}
