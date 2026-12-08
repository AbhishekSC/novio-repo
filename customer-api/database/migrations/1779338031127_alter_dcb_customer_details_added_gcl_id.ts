import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import DcbCustomerDetail from 'App/Models/DcbCustomerDetail';

export default class AlterDcbCustomerDetailsAddGclId extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(DcbCustomerDetail.table, (table) => {
      table.string(DcbCustomerDetail.columnName('gclId')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(DcbCustomerDetail.table, (table) => {
      table.dropColumn(DcbCustomerDetail.columnName('gclId'));
    });
  }
}
