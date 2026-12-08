import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import UnregisteredCustomer from 'App/Models/UnregisteredCustomer';

export default class AlterUnregisteredCustomerAddRblNovioLeadDetails extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(UnregisteredCustomer.table, (table) => {
      table.string(UnregisteredCustomer.columnName('rblNovioLeadStatus')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(UnregisteredCustomer.table, (table) => {
      table.dropColumn(UnregisteredCustomer.columnName('rblNovioLeadStatus'));
    });
  }
}
