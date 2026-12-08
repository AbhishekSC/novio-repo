import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import DcbRequestResponseLog from 'App/Models/DcbRequestResponseLog';

export default class extends BaseSchema {
  protected tableName = 'dcb_request_response_logs';

  public async up(): Promise<void> {
    this.schema.createTable(DcbRequestResponseLog.table, (table) => {
      table.bigInteger(DcbRequestResponseLog.columnName('id')).primary();
      table.bigInteger(DcbRequestResponseLog.columnName('customerId')).notNullable().index();
      table.string(DcbRequestResponseLog.columnName('step')).notNullable().index();
      table.string(DcbRequestResponseLog.columnName('module'));
      table.jsonb(DcbRequestResponseLog.columnName('request'));
      table.text(DcbRequestResponseLog.columnName('requestRaw'));
      table.jsonb(DcbRequestResponseLog.columnName('requestEncrypted'));
      table.jsonb(DcbRequestResponseLog.columnName('response'));
      table.text(DcbRequestResponseLog.columnName('responseRaw'));
      table.jsonb(DcbRequestResponseLog.columnName('responseEncrypted'));
      table.text(DcbRequestResponseLog.columnName('errorDetails'));
      table.integer(DcbRequestResponseLog.columnName('responseTime'));
      table.dateTime(DcbRequestResponseLog.columnName('createdAt')).index();
      table.dateTime(DcbRequestResponseLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(DcbRequestResponseLog.table);
  }
}
