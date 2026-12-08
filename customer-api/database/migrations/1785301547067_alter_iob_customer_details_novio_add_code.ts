import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import IobCustomerDetailsNovio from 'App/Models/IobCustomerDetailsNovio';

export default class AlterIobCustomerDetailsNovioAddCode extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(IobCustomerDetailsNovio.table, (table) => {
      table.string(IobCustomerDetailsNovio.columnName('code'), 20).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(IobCustomerDetailsNovio.table, (table) => {
      table.dropColumn(IobCustomerDetailsNovio.columnName('code'));
    });
  }
}
