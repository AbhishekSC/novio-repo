import BaseSchema from '@ioc:Adonis/Lucid/Schema';

import CustomerValuePack from 'App/Models/CustomerValuePack';

export default class AlterCustomerValuePacks extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(CustomerValuePack.table, (table) => {
      table.string(CustomerValuePack.columnName('documentId')).index();
      table.integer(CustomerValuePack.columnName('invoiceNumber')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(CustomerValuePack.table, (table) => {
      table.dropColumn(CustomerValuePack.columnName('documentId'));
      table.dropColumn(CustomerValuePack.columnName('invoiceNumber'));
    });
  }
}
