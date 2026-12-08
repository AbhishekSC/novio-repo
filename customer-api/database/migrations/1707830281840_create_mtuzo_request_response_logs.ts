import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import MtuzoRequestResponseLog from 'App/Models/MtuzoRequestResponseLog';

export default class CreateMtuzoRequestResponseLog extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(MtuzoRequestResponseLog.table, (table) => {
      table.bigInteger(MtuzoRequestResponseLog.columnName('id')).primary();
      table.bigInteger(MtuzoRequestResponseLog.columnName('customerId')).notNullable().index();
      table.string(MtuzoRequestResponseLog.columnName('step'), 30).notNullable().index();
      table.jsonb(MtuzoRequestResponseLog.columnName('request')).nullable();
      table.text(MtuzoRequestResponseLog.columnName('requestRaw')).nullable();
      table.jsonb(MtuzoRequestResponseLog.columnName('response')).nullable();
      table.text(MtuzoRequestResponseLog.columnName('responseRaw')).nullable();
      table.string(MtuzoRequestResponseLog.columnName('status'), 30).notNullable().index();
      table.jsonb(MtuzoRequestResponseLog.columnName('errorDetails')).nullable();
      table.dateTime(MtuzoRequestResponseLog.columnName('createdAt')).index();
      table.dateTime(MtuzoRequestResponseLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(MtuzoRequestResponseLog.table);
  }
}
