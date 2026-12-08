import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerEventActionMapping from 'App/Models/CustomerEventActionMapping';

export default class AlterCustomerEventActionMappingsDropUnique extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(CustomerEventActionMapping.table, (table) => {
      table.dropUnique([CustomerEventActionMapping.columnName('customerId')]);
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(CustomerEventActionMapping.table, (table) => {
      table.unique([CustomerEventActionMapping.columnName('customerId')]);
    });
  }
}
