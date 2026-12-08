import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerValuePack from 'App/Models/CustomerValuePack';

export default class AlterCustomerValuePack extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(CustomerValuePack.table, (table) => {
      table.boolean(CustomerValuePack.columnName('isDeleted')).defaultTo(false);
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(CustomerValuePack.table, (table) => {
      table.dropColumn(CustomerValuePack.columnName('isDeleted'));
    });
  }
}
