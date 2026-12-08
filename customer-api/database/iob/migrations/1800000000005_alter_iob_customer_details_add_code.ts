import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import IobCustomerDetail from 'App/Models/IobCustomerDetail';

export default class AlterIobCustomerDetailsAddCode extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(IobCustomerDetail.table, (table) => {
      table.string(IobCustomerDetail.columnName('code'), 20).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(IobCustomerDetail.table, (table) => {
      table.dropColumn(IobCustomerDetail.columnName('code'));
    });
  }
}
