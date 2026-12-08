import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import IobCustomerDetailsNovio from 'App/Models/IobCustomerDetailsNovio';

export default class AlterIobCustomerDetailsNovioAddMeta extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(IobCustomerDetailsNovio.table, (table) => {
      table.jsonb(IobCustomerDetailsNovio.columnName('meta'));
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(IobCustomerDetailsNovio.table, (table) => {
      table.dropColumn(IobCustomerDetailsNovio.columnName('meta'));
    });
  }
}
