import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import IobRazorpayOrder from 'App/Models/IobRazorpayOrder';
import IobRazorpayPayment from 'App/Models/IobRazorpayPayment';
import IobRazorpayRefund from 'App/Models/IobRazorpayRefund';

export default class CreateIobRazorpayRefunds extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(IobRazorpayRefund.table, (table) => {
      table.bigInteger(IobRazorpayRefund.columnName('id')).primary();
      table
        .bigInteger(IobRazorpayRefund.columnName('iobRazorpayPaymentId'))
        .references('id')
        .inTable(IobRazorpayPayment.table)
        .unique()
        .onDelete('CASCADE')
        .notNullable();
      table
        .bigInteger(IobRazorpayRefund.columnName('iobRazorpayOrderId'))
        .references('id')
        .inTable(IobRazorpayOrder.table)
        .index()
        .onDelete('CASCADE')
        .notNullable();
      table.string(IobRazorpayRefund.columnName('refundId')).unique();
      table.bigInteger(IobRazorpayRefund.columnName('amount')).unsigned();
      table.string(IobRazorpayRefund.columnName('status'), 50).index();
      table.string(IobRazorpayRefund.columnName('reason'), 255);
      table.integer(IobRazorpayRefund.columnName('retryCount')).defaultTo(0);
      table.jsonb(IobRazorpayRefund.columnName('meta'));

      table.dateTime(IobRazorpayRefund.columnName('createdAt')).index();
      table.dateTime(IobRazorpayRefund.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(IobRazorpayRefund.table);
  }
}
