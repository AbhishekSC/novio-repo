import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import IobCustomerDetail from 'App/Models/IobCustomerDetail';

export default class AlterIobCustomerDetailsAddCardClosed extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(IobCustomerDetail.table, (table) => {
      table.boolean(IobCustomerDetail.columnName('cardClosed'));
      table.dateTime(IobCustomerDetail.columnName('cardClosedDate'));
      table.string(IobCustomerDetail.columnName('cardCreationAccountNo')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(IobCustomerDetail.table, (table) => {
      table.dropColumn(IobCustomerDetail.columnName('cardClosed'));
      table.dropColumn(IobCustomerDetail.columnName('cardClosedDate'));
      table.dropColumn(IobCustomerDetail.columnName('cardCreationAccountNo'));
    });
  }
}
