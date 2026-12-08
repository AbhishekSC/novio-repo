import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import IobCustomerDetail from 'App/Models/IobCustomerDetail';

export default class AlterIobCustomerDetailAddIsPurged extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(IobCustomerDetail.table, (table) => {
      table.boolean(IobCustomerDetail.columnName('isPurged')).defaultTo(false);
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(IobCustomerDetail.table, (table) => {
      table.dropColumn(IobCustomerDetail.columnName('isPurged'));
    });
  }
}
