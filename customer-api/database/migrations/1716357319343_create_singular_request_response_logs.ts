import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import SingularRequestResponseLog from 'App/Models/SingularRequestResponseLog';

export default class SingularRequestResponseLogs extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(SingularRequestResponseLog.table, (table) => {
      table.bigInteger(SingularRequestResponseLog.columnName('id')).primary();
      table.string(SingularRequestResponseLog.columnName('step')).index();
      table.jsonb(SingularRequestResponseLog.columnName('request'));
      table.text(SingularRequestResponseLog.columnName('requestRaw'));
      table.jsonb(SingularRequestResponseLog.columnName('response'));
      table.text(SingularRequestResponseLog.columnName('responseRaw'));
      table.jsonb(SingularRequestResponseLog.columnName('errorDetails'));
      table.bigInteger(SingularRequestResponseLog.columnName('responseTime'));
      table.dateTime(SingularRequestResponseLog.columnName('createdAt')).index();
      table.dateTime(SingularRequestResponseLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(SingularRequestResponseLog.table);
  }
}
