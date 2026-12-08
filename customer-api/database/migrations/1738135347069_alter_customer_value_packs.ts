import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerValuePack from 'App/Models/CustomerValuePack';

export default class AlterCustomerValuePacks extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(CustomerValuePack.table, (table) => {
      table.dateTime(CustomerValuePack.columnName('startDate')).alter().nullable();
      table.integer(CustomerValuePack.columnName('retryCount'));
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(CustomerValuePack.table, (table) => {
      table.dateTime(CustomerValuePack.columnName('startDate')).alter().notNullable();
      table.dropColumn(CustomerValuePack.columnName('retryCount'));
    });
  }
}
