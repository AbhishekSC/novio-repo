import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import IobCustomerDetail from 'App/Models/IobCustomerDetail';

export default class AlterIobCustomerDetailsAddCreditCardUtilization extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(IobCustomerDetail.table, (table) => {
      table.decimal(IobCustomerDetail.columnName('creditCardUtilization'), 5, 2);
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(IobCustomerDetail.table, (table) => {
      table.dropColumn(IobCustomerDetail.columnName('creditCardUtilization'));
    });
  }
}
