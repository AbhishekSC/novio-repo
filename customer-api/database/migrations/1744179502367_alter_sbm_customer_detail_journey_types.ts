import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';

export default class AlterSbmCustomerDetailJourneyType extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(SbmCustomerDetail.table, (table) => {
      table.string(SbmCustomerDetail.columnName('journeyType'));
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(SbmCustomerDetail.table, (table) => {
      table.dropColumn(SbmCustomerDetail.columnName('journeyType'));
    });
  }
}
