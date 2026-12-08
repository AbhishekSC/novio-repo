import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';
import DcbCustomerDetail from 'App/Models/DcbCustomerDetail';

export default class AlterSbmDcbCustomerDetailsMobileUnique extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(SbmCustomerDetail.table, (table) => {
      table.unique([SbmCustomerDetail.columnName('mobile')]);
    });

    this.schema.alterTable(DcbCustomerDetail.table, (table) => {
      table.unique([DcbCustomerDetail.columnName('mobile')]);
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(SbmCustomerDetail.table, (table) => {
      table.dropUnique([SbmCustomerDetail.columnName('mobile')]);
    });

    this.schema.alterTable(DcbCustomerDetail.table, (table) => {
      table.dropUnique([DcbCustomerDetail.columnName('mobile')]);
    });
  }
}
