import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import YesBankCustomerDetail from 'App/Models/YesBankCustomerDetail';

export default class AlterYesBankCustomerDetailsAddRejectionDate extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(YesBankCustomerDetail.table, (table) => {
      table.dateTime(YesBankCustomerDetail.columnName('rejectionDate')).nullable().index();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(YesBankCustomerDetail.table, (table) => {
      table.dropColumn(YesBankCustomerDetail.columnName('rejectionDate'));
    });
  }
}
