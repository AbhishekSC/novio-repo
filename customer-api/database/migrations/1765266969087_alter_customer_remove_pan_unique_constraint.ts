import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import Customer from 'App/Models/Customer';

export default class AlterCustomerRemovePanUniqueConstraint extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(Customer.table, (table) => {
      table.dropUnique([Customer.columnName('pan')]);
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(Customer.table, (table) => {
      table.unique([Customer.columnName('pan')]);
    });
  }
}
