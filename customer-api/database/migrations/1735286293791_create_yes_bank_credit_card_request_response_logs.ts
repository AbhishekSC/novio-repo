import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import YesBankCreditCardRequestResponseLog from 'App/Models/YesBankCreditCardRequestResponseLog';

export default class CreateYesBankCreditCardRequestResponseLogs extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(YesBankCreditCardRequestResponseLog.table, (table) => {
      table.bigInteger(YesBankCreditCardRequestResponseLog.columnName('id')).primary();
      table.bigInteger(YesBankCreditCardRequestResponseLog.columnName('customerId')).notNullable().index();
      table.string(YesBankCreditCardRequestResponseLog.columnName('step'), 30).notNullable().index();
      table.jsonb(YesBankCreditCardRequestResponseLog.columnName('request')).nullable();
      table.text(YesBankCreditCardRequestResponseLog.columnName('requestRaw')).nullable();
      table.text(YesBankCreditCardRequestResponseLog.columnName('encryptedRequest')).nullable();
      table.jsonb(YesBankCreditCardRequestResponseLog.columnName('response')).nullable();
      table.text(YesBankCreditCardRequestResponseLog.columnName('responseRaw')).nullable();
      table.text(YesBankCreditCardRequestResponseLog.columnName('encryptedResponse')).nullable();
      table.jsonb(YesBankCreditCardRequestResponseLog.columnName('errorDetails')).nullable();
      table.dateTime(YesBankCreditCardRequestResponseLog.columnName('createdAt')).index();
      table.dateTime(YesBankCreditCardRequestResponseLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(YesBankCreditCardRequestResponseLog.table);
  }
}
