import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';

export default class AlterSbmCustomerDetailAddCardIssuedDate extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(SbmCustomerDetail.table, (table) => {
      table.dateTime(SbmCustomerDetail.columnName('cardIssuedDate')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(SbmCustomerDetail.table, (table) => {
      table.dropColumn(SbmCustomerDetail.columnName('cardIssuedDate'));
    });
  }
}
