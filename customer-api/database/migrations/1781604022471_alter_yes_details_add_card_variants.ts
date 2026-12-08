import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import YesBankCustomerDetail from 'App/Models/YesBankCustomerDetail';

export default class AlterYesBankCustomerDetailsAddCardVariants extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(YesBankCustomerDetail.table, (table) => {
      table.string(YesBankCustomerDetail.columnName('creditCardVariant'), 50).nullable();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(YesBankCustomerDetail.table, (table) => {
      table.dropColumn(YesBankCustomerDetail.columnName('creditCardVariant'));
    });
  }
}
