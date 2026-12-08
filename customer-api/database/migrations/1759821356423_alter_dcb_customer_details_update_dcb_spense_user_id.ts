import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import DcbCustomerDetail from 'App/Models/DcbCustomerDetail';

export default class AlterDcbCustomerDetailsUpdateSpenseUserId extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(DcbCustomerDetail.table, (table) => {
      table.setNullable(DcbCustomerDetail.columnName('dcbSpenseUserId'));
      table.string(DcbCustomerDetail.columnName('creditCardVariant'), 50).nullable();
    });
  }
}
