import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import IobCustomerDetail from 'App/Models/IobCustomerDetail';

export default class AlterIobCustomerDetailsAddVirtualCardActivated extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(IobCustomerDetail.table, (table) => {
      table.boolean(IobCustomerDetail.columnName('virtualCardActivated')).defaultTo(false).index();
      table.timestamp(IobCustomerDetail.columnName('cardActivationDate'));
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(IobCustomerDetail.table, (table) => {
      table.dropColumn(IobCustomerDetail.columnName('virtualCardActivated'));
      table.dropColumn(IobCustomerDetail.columnName('cardActivationDate'));
    });
  }
}
