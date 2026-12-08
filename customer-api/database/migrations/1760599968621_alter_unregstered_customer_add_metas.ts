import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import UnregisteredCustomer from 'App/Models/UnregisteredCustomer';

export default class AlterUnregsteredCustomerAddMeta extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(UnregisteredCustomer.table, (table) => {
      table.jsonb(UnregisteredCustomer.columnName('meta'));
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(UnregisteredCustomer.table, (table) => {
      table.dropColumn(UnregisteredCustomer.columnName('meta'));
    });
  }
}
