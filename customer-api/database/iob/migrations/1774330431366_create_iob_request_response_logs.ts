import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import IobRequestResponseLog from 'App/Models/IobRequestResponseLog';

export default class CreateIobRequestResponseLog extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(IobRequestResponseLog.table, (table) => {
      table.bigInteger(IobRequestResponseLog.columnName('id')).primary();
      table.bigInteger(IobRequestResponseLog.columnName('customerId')).notNullable().index();
      table.bigInteger(IobRequestResponseLog.columnName('iobCustomerDetailId')).index();
      table.string(IobRequestResponseLog.columnName('step'), 100).notNullable().index();
      table.jsonb(IobRequestResponseLog.columnName('request'));
      table.jsonb(IobRequestResponseLog.columnName('response'));
      table.text(IobRequestResponseLog.columnName('requestRaw'));
      table.text(IobRequestResponseLog.columnName('responseRaw'));
      table.text(IobRequestResponseLog.columnName('requestEncrypted'));
      table.text(IobRequestResponseLog.columnName('responseEncrypted'));
      table.text(IobRequestResponseLog.columnName('errorDetails'));
      table.integer(IobRequestResponseLog.columnName('responseTime'));
      table.jsonb(IobRequestResponseLog.columnName('meta'));

      table.dateTime(IobRequestResponseLog.columnName('createdAt')).index();
      table.dateTime(IobRequestResponseLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(IobRequestResponseLog.table);
  }
}
