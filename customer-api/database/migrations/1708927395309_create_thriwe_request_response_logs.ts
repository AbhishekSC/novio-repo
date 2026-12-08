import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import ThriweRequestResponseLog from 'App/Models/ThriweRequestResponseLog';

export default class CreateThriweRequestResponseLog extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(ThriweRequestResponseLog.table, (table) => {
      table.bigInteger(ThriweRequestResponseLog.columnName('id')).primary();
      table.bigInteger(ThriweRequestResponseLog.columnName('customerId')).index();
      table.string(ThriweRequestResponseLog.columnName('step'), 30).notNullable().index();
      table.jsonb(ThriweRequestResponseLog.columnName('request'));
      table.text(ThriweRequestResponseLog.columnName('requestRaw'));
      table.jsonb(ThriweRequestResponseLog.columnName('response'));
      table.text(ThriweRequestResponseLog.columnName('responseRaw'));
      table.jsonb(ThriweRequestResponseLog.columnName('errorDetails'));

      table.dateTime(ThriweRequestResponseLog.columnName('createdAt')).index();
      table.dateTime(ThriweRequestResponseLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(ThriweRequestResponseLog.table);
  }
}
