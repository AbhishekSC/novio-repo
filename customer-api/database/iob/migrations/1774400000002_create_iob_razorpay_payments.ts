import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import IobRazorpayOrder from 'App/Models/IobRazorpayOrder';
import IobRazorpayPayment from 'App/Models/IobRazorpayPayment';

export default class CreateIobRazorpayPayments extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(IobRazorpayPayment.table, (table) => {
      table.bigInteger(IobRazorpayPayment.columnName('id')).primary();
      table
        .bigInteger(IobRazorpayPayment.columnName('iobRazorpayOrderId'))
        .references('id')
        .inTable(IobRazorpayOrder.table)
        .index()
        .onDelete('CASCADE')
        .notNullable();
      table.string(IobRazorpayPayment.columnName('paymentId')).notNullable().unique();
      table.bigInteger(IobRazorpayPayment.columnName('amount')).unsigned().notNullable();
      table.string(IobRazorpayPayment.columnName('status'), 50).notNullable().index();
      table.boolean(IobRazorpayPayment.columnName('isSignatureVerified')).notNullable().defaultTo(false);
      table.jsonb(IobRazorpayPayment.columnName('meta')).nullable();

      table.dateTime(IobRazorpayPayment.columnName('createdAt')).index();
      table.dateTime(IobRazorpayPayment.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(IobRazorpayPayment.table);
  }
}
