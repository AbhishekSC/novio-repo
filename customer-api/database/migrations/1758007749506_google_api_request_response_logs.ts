import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import GoogleApiRequestResponseLog from 'App/Models/GoogleApiRequestResponseLog';

export default class CreateGoogleApiResponseLog extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(GoogleApiRequestResponseLog.table, (table) => {
      table.bigInteger(GoogleApiRequestResponseLog.columnName('id')).primary();
      table.string(GoogleApiRequestResponseLog.columnName('deviceId'), 150).notNullable().index();
      table.string(GoogleApiRequestResponseLog.columnName('step'), 30).notNullable().index();
      table.jsonb(GoogleApiRequestResponseLog.columnName('request'));
      table.text(GoogleApiRequestResponseLog.columnName('requestRaw'));
      table.jsonb(GoogleApiRequestResponseLog.columnName('response'));
      table.text(GoogleApiRequestResponseLog.columnName('responseRaw'));
      table.jsonb(GoogleApiRequestResponseLog.columnName('errorDetails'));
      table.integer(GoogleApiRequestResponseLog.columnName('responseTime'));

      table.dateTime(GoogleApiRequestResponseLog.columnName('createdAt')).index();
      table.dateTime(GoogleApiRequestResponseLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(GoogleApiRequestResponseLog.table);
  }
}
