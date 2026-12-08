import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import YesBankCustomerDetail from 'App/Models/YesBankCustomerDetail';

export default class AlterYesBankCustomerDetailsAddRupayConsentId extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(YesBankCustomerDetail.table, (table) => {
      table.string(YesBankCustomerDetail.columnName('rupayCardConsentId'), 250).nullable();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(YesBankCustomerDetail.table, (table) => {
      table.dropColumn(YesBankCustomerDetail.columnName('rupayCardConsentId'));
    });
  }
}
