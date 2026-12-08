import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';

export default class AlterSbmCustomerDetailAddCreditCardClosureInitiatedAt extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(SbmCustomerDetail.table, (table) => {
      table.boolean(SbmCustomerDetail.columnName('creditCardClosureInitiated'));
      table.dateTime(SbmCustomerDetail.columnName('creditCardClosureInitiatedAt'));
      table.boolean(SbmCustomerDetail.columnName('creditCardClosureWithdraw'));
      table.dateTime(SbmCustomerDetail.columnName('creditCardClosureWithdrawAt'));
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(SbmCustomerDetail.table, (table) => {
      table.dropColumn(SbmCustomerDetail.columnName('creditCardClosureInitiated'));
      table.dropColumn(SbmCustomerDetail.columnName('creditCardClosureInitiatedAt'));
      table.dropColumn(SbmCustomerDetail.columnName('creditCardClosureWithdraw'));
      table.dropColumn(SbmCustomerDetail.columnName('creditCardClosureWithdrawAt'));
    });
  }
}
