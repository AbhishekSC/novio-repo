import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import YesBankCustomerDetail from 'App/Models/YesBankCustomerDetail';

export default class CreateAlterYesBankCustomerDetails extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(YesBankCustomerDetail.table, (table) => {
      table.text(YesBankCustomerDetail.columnName('subStatus')).nullable();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(YesBankCustomerDetail.table, (table) => {
      table.dropColumn(YesBankCustomerDetail.columnName('subStatus'));
    });
  }
}
