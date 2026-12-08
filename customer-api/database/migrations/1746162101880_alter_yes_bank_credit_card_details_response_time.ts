import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import YesBankCreditCardRequestResponseLog from 'App/Models/YesBankCreditCardRequestResponseLog';

export default class AlterYesBankCreditCardRequestResponse extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(YesBankCreditCardRequestResponseLog.table, (table) => {
      table.integer(YesBankCreditCardRequestResponseLog.columnName('responseTime')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(YesBankCreditCardRequestResponseLog.table, (table) => {
      table.dropColumn(YesBankCreditCardRequestResponseLog.columnName('responseTime'));
    });
  }
}
