import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import SbmCustomerDetail from '../../app/Models/SbmCustomerDetail';
import YesBankCustomerDetail from '../../app/Models/YesBankCustomerDetail';

export default class AlterSbmYesCustomerDetailsAddGclId extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(SbmCustomerDetail.table, (table) => {
      table.string(SbmCustomerDetail.columnName('gclId')).index();
    });
    this.schema.alterTable(YesBankCustomerDetail.table, (table) => {
      table.string(YesBankCustomerDetail.columnName('gclId')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(SbmCustomerDetail.table, (table) => {
      table.dropColumn(SbmCustomerDetail.columnName('gclId'));
    });
    this.schema.alterTable(YesBankCustomerDetail.table, (table) => {
      table.dropColumn(YesBankCustomerDetail.columnName('gclId'));
    });
  }
}
