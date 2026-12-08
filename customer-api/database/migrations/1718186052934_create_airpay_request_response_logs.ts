import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import PaymentRequestResponseLog from 'App/Models/PaymentRequestResponseLog';

export default class CreateAirpayRequestResponseLog extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(PaymentRequestResponseLog.table, (table) => {
      table.bigInteger(PaymentRequestResponseLog.columnName('id')).primary();
      table.bigInteger(PaymentRequestResponseLog.columnName('customerId')).notNullable().index();
      table.string(PaymentRequestResponseLog.columnName('step'), 30).notNullable().index();
      table.jsonb(PaymentRequestResponseLog.columnName('request')).nullable();
      table.text(PaymentRequestResponseLog.columnName('requestRaw')).nullable();
      table.jsonb(PaymentRequestResponseLog.columnName('response')).nullable();
      table.text(PaymentRequestResponseLog.columnName('responseRaw')).nullable();
      table.jsonb(PaymentRequestResponseLog.columnName('errorDetails')).nullable();
      table.decimal(PaymentRequestResponseLog.columnName('responseTime'));

      table.dateTime(PaymentRequestResponseLog.columnName('createdAt')).index();
      table.dateTime(PaymentRequestResponseLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(PaymentRequestResponseLog.table);
  }
}
