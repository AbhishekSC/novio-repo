import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import YesBankCustomerDetail from 'App/Models/YesBankCustomerDetail';
import YesBankCreditCardRequestResponseLog from 'App/Models/YesBankCreditCardRequestResponseLog';

export default class AlterYesBankCustomerDetail extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(YesBankCustomerDetail.table, (table) => {
      table.string(YesBankCustomerDetail.columnName('consentId'), 250).nullable().alter();
      table.string(YesBankCustomerDetail.columnName('accountKey'), 250).nullable().alter();
      table.string(YesBankCustomerDetail.columnName('customerKey'), 250).nullable().alter();
    });

    this.schema.alterTable(YesBankCreditCardRequestResponseLog.table, (table) => {
      table.string(YesBankCreditCardRequestResponseLog.columnName('step'), 50).nullable().alter();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(YesBankCustomerDetail.table, (table) => {
      table.string(YesBankCustomerDetail.columnName('consentId'), 100).nullable().alter();
      table.string(YesBankCustomerDetail.columnName('accountKey'), 100).nullable().alter();
      table.string(YesBankCustomerDetail.columnName('customerKey'), 100).nullable().alter();
    });

    this.schema.alterTable(YesBankCreditCardRequestResponseLog.table, (table) => {
      table.string(YesBankCreditCardRequestResponseLog.columnName('step'), 25).nullable().alter();
    });
  }
}
