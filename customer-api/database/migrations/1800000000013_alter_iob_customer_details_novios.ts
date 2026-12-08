import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import IobCustomerDetailsNovio from 'App/Models/IobCustomerDetailsNovio';

export default class AlterIobCustomerDetailsNovio extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(IobCustomerDetailsNovio.table, (table) => {
      table.boolean(IobCustomerDetailsNovio.columnName('cardClosed'));
      table.dateTime(IobCustomerDetailsNovio.columnName('cardClosedDate'));
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(IobCustomerDetailsNovio.table, (table) => {
      table.dropColumn(IobCustomerDetailsNovio.columnName('cardClosed'));
      table.dropColumn(IobCustomerDetailsNovio.columnName('cardClosedDate'));
    });
  }
}
