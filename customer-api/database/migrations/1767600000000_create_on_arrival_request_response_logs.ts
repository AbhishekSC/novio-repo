import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import OnArrivalRequestResponseLog from 'App/Models/OnArrivalRequestResponseLog';

export default class CreateOnArrivalRequestResponseLogs extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(OnArrivalRequestResponseLog.table, (table) => {
      table.bigInteger(OnArrivalRequestResponseLog.columnName('id')).primary();
      table.string(OnArrivalRequestResponseLog.columnName('webhookType'), 50).notNullable().index();
      table.bigInteger(OnArrivalRequestResponseLog.columnName('customerId')).nullable().index();
      table.bigInteger(OnArrivalRequestResponseLog.columnName('bookingTransactionId')).notNullable().index();
      table.bigInteger(OnArrivalRequestResponseLog.columnName('refundSubTransactionId')).nullable();
      table.jsonb(OnArrivalRequestResponseLog.columnName('request')).notNullable();
      table.text(OnArrivalRequestResponseLog.columnName('requestRaw')).notNullable();
      table.text(OnArrivalRequestResponseLog.columnName('responseRaw')).notNullable();
      table.jsonb(OnArrivalRequestResponseLog.columnName('response')).notNullable();
      table.decimal(OnArrivalRequestResponseLog.columnName('responseTime')).notNullable();
      table.integer(OnArrivalRequestResponseLog.columnName('statusCode')).notNullable();

      table.dateTime(OnArrivalRequestResponseLog.columnName('createdAt')).index();
      table.dateTime(OnArrivalRequestResponseLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(OnArrivalRequestResponseLog.table);
  }
}
