import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerJourneyExperience from 'App/Models/CustomerJourneyExperience';

export default class AddIobNovioStatusToCustomerJourneyExperiences extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.table(CustomerJourneyExperience.table, (table) => {
      table
        .string(CustomerJourneyExperience.columnName('iobNovioStatus'), 50)
        .index()
        .nullable()
        .after(CustomerJourneyExperience.columnName('dcbNovioStatus'));
    });
  }

  public async down(): Promise<void> {
    this.schema.table(CustomerJourneyExperience.table, (table) => {
      table.dropColumn(CustomerJourneyExperience.columnName('iobNovioStatus'));
    });
  }
}
