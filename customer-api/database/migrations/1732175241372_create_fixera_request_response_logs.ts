import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import FixeraRequestResponseLog from 'App/Models/FixeraRequestResponseLog';

export default class CreateFixeraRequestResponseLog extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(FixeraRequestResponseLog.table, (table) => {
      table.bigInteger(FixeraRequestResponseLog.columnName('id')).primary();
      table.bigInteger(FixeraRequestResponseLog.columnName('customerId')).notNullable().index();
      table.string(FixeraRequestResponseLog.columnName('step'), 30).notNullable().index();
      table.jsonb(FixeraRequestResponseLog.columnName('request')).nullable();
      table.text(FixeraRequestResponseLog.columnName('requestRaw')).nullable();
      table.jsonb(FixeraRequestResponseLog.columnName('response')).nullable();
      table.text(FixeraRequestResponseLog.columnName('responseRaw')).nullable();
      table.jsonb(FixeraRequestResponseLog.columnName('errorDetails')).nullable();

      table.dateTime(FixeraRequestResponseLog.columnName('createdAt')).index();
      table.dateTime(FixeraRequestResponseLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(FixeraRequestResponseLog.table);
  }
}
