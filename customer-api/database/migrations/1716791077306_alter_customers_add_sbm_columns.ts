import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import Customer from 'App/Models/Customer';

export default class extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(Customer.table, (table) => {
      table.string(Customer.columnName('sbmMobile')).index();
      table.string(Customer.columnName('sbmEmail')).index();
      table.boolean(Customer.columnName('showSbm')).defaultTo(false);
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(Customer.table, (table) => {
      table.dropColumn(Customer.columnName('sbmMobile'));
      table.dropColumn(Customer.columnName('sbmEmail'));
      table.dropColumn(Customer.columnName('showSbm'));
    });
  }
}
