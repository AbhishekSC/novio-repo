import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import DcbCustomerDetail from 'App/Models/DcbCustomerDetail';

export default class AlterDcbCustomerDetailsAddEntityId extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(DcbCustomerDetail.table, (table) => {
      table.string(DcbCustomerDetail.columnName('entityId'), 255).nullable().index();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(DcbCustomerDetail.table, (table) => {
      table.dropColumn(DcbCustomerDetail.columnName('entityId'));
    });
  }
}
