import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import DcbCustomerDetail from 'App/Models/DcbCustomerDetail';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';

export default class AlterCustomerDetailAddHomeJourneyExperience extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(SbmCustomerDetail.table, (table) => {
      table.string(SbmCustomerDetail.columnName('homeJourneyExperience'));
    });

    this.schema.alterTable(DcbCustomerDetail.table, (table) => {
      table.string(DcbCustomerDetail.columnName('homeJourneyExperience'));
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(SbmCustomerDetail.table, (table) => {
      table.dropColumn(SbmCustomerDetail.columnName('homeJourneyExperience'));
    });

    this.schema.alterTable(DcbCustomerDetail.table, (table) => {
      table.dropColumn(DcbCustomerDetail.columnName('homeJourneyExperience'));
    });
  }
}
