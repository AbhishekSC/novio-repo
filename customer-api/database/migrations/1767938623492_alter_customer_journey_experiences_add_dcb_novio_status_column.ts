import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerJourneyExperience from 'App/Models/CustomerJourneyExperience';

export default class AlterCustomerJourneyExperiencesAddDcbNovioStatusColumn extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(CustomerJourneyExperience.table, (table) => {
      table.string(CustomerJourneyExperience.columnName('dcbNovioStatus')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(CustomerJourneyExperience.table, (table) => {
      table.dropColumn(CustomerJourneyExperience.columnName('dcbNovioStatus'));
    });
  }
}
