import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CredilioRequestResponseLog from 'App/Models/CredilioRequestResponseLog';

export default class CreateCredilioRequestResponseLog extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(CredilioRequestResponseLog.table, (table) => {
      table.bigInteger(CredilioRequestResponseLog.columnName('id')).primary();
      table.bigInteger(CredilioRequestResponseLog.columnName('customerId')).nullable().index();
      table.bigInteger(CredilioRequestResponseLog.columnName('customerRegistrationId')).nullable().index();
      table.string(CredilioRequestResponseLog.columnName('step'), 30).notNullable().index();
      table.text(CredilioRequestResponseLog.columnName('request')).nullable();
      table.text(CredilioRequestResponseLog.columnName('response')).nullable();
      table.string(CredilioRequestResponseLog.columnName('status'), 30).notNullable().index();
      table.jsonb(CredilioRequestResponseLog.columnName('errorDetails')).nullable();
      table.dateTime(CredilioRequestResponseLog.columnName('createdAt')).index();
      table.dateTime(CredilioRequestResponseLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(CredilioRequestResponseLog.table);
  }
}
