import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import IobRazorpayOrder from 'App/Models/IobRazorpayOrder';

export default class CreateIobRazorpayOrders extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(IobRazorpayOrder.table, (table) => {
      table.bigInteger(IobRazorpayOrder.columnName('id')).primary();
      table.bigInteger(IobRazorpayOrder.columnName('customerId')).notNullable().index();
      table.bigInteger(IobRazorpayOrder.columnName('iobCustomerDetailId')).notNullable().index();
      table.string(IobRazorpayOrder.columnName('orderId')).notNullable().unique();
      table.bigInteger(IobRazorpayOrder.columnName('orderAmount')).unsigned().notNullable();
      table.string(IobRazorpayOrder.columnName('orderCurrency'), 10).notNullable().defaultTo('INR');
      table.string(IobRazorpayOrder.columnName('orderReceipt'), 100).nullable();
      table.string(IobRazorpayOrder.columnName('orderStatus'), 50).notNullable().index();
      table.string(IobRazorpayOrder.columnName('refundStatus'), 50);

      table.dateTime(IobRazorpayOrder.columnName('createdAt')).notNullable().index();
      table.dateTime(IobRazorpayOrder.columnName('updatedAt')).notNullable().index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(IobRazorpayOrder.table);
  }
}
