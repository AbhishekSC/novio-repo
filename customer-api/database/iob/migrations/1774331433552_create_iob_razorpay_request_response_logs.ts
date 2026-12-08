import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import IobRazorpayRequestResponseLog from 'App/Models/IobRazorpayRequestResponseLog';

export default class CreateIobRazorpayRequestResponseLogs extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(IobRazorpayRequestResponseLog.table, (table) => {
      table.bigInteger(IobRazorpayRequestResponseLog.columnName('id')).primary();
      table.bigInteger(IobRazorpayRequestResponseLog.columnName('customerId')).notNullable().index();
      table.bigInteger(IobRazorpayRequestResponseLog.columnName('iobCustomerDetailId')).notNullable().index();
      table.bigInteger(IobRazorpayRequestResponseLog.columnName('iobRazorpayOrderId')).nullable().index();
      table.string(IobRazorpayRequestResponseLog.columnName('step'), 100).notNullable().index();
      table.jsonb(IobRazorpayRequestResponseLog.columnName('request'));
      table.jsonb(IobRazorpayRequestResponseLog.columnName('response'));
      table.text(IobRazorpayRequestResponseLog.columnName('requestRaw'));
      table.text(IobRazorpayRequestResponseLog.columnName('responseRaw'));
      table.text(IobRazorpayRequestResponseLog.columnName('errorDetails'));
      table.integer(IobRazorpayRequestResponseLog.columnName('responseTime'));
      table.jsonb(IobRazorpayRequestResponseLog.columnName('meta'));

      table.dateTime(IobRazorpayRequestResponseLog.columnName('createdAt')).index();
      table.dateTime(IobRazorpayRequestResponseLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(IobRazorpayRequestResponseLog.table);
  }
}
