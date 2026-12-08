import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import IobRazorpayOrder from 'App/Models/IobRazorpayOrder';

export default class AddSourceToIobRazorpayOrders extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(IobRazorpayOrder.table, (table) => {
      table.string(IobRazorpayOrder.columnName('source'), 50).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(IobRazorpayOrder.table, (table) => {
      table.dropColumn(IobRazorpayOrder.columnName('source'));
    });
  }
}
