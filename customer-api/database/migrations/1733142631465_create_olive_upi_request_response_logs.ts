import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import OliveUpiRequestResponseLog from 'App/Models/OliveUpiRequestResponseLog';

export default class CreateOliveUpiRequestResponseLog extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(OliveUpiRequestResponseLog.table, (table) => {
      table.bigInteger(OliveUpiRequestResponseLog.columnName('id')).primary();
      table.bigInteger(OliveUpiRequestResponseLog.columnName('customerId')).notNullable().index();
      table.string(OliveUpiRequestResponseLog.columnName('step'), 30).notNullable().index();
      table.jsonb(OliveUpiRequestResponseLog.columnName('request'));
      table.text(OliveUpiRequestResponseLog.columnName('requestRaw'));
      table.jsonb(OliveUpiRequestResponseLog.columnName('response'));
      table.text(OliveUpiRequestResponseLog.columnName('responseRaw'));
      table.jsonb(OliveUpiRequestResponseLog.columnName('errorDetails'));
      table.decimal(OliveUpiRequestResponseLog.columnName('responseTime'));

      table.dateTime(OliveUpiRequestResponseLog.columnName('createdAt')).index();
      table.dateTime(OliveUpiRequestResponseLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(OliveUpiRequestResponseLog.table);
  }
}
