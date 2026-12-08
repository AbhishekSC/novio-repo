import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import IobCustomerDetailsNovio from 'App/Models/IobCustomerDetailsNovio';

export default class AlterIobCustomerDetailsNovioAddStatusColumns extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(IobCustomerDetailsNovio.table, (table) => {
      table.string(IobCustomerDetailsNovio.columnName('status'), 100).index();
      table.string(IobCustomerDetailsNovio.columnName('subStatus'), 100).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(IobCustomerDetailsNovio.table, (table) => {
      table.dropColumn(IobCustomerDetailsNovio.columnName('status'));
      table.dropColumn(IobCustomerDetailsNovio.columnName('subStatus'));
    });
  }
}
