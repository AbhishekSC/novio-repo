import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerJourneyExperience from 'App/Models/CustomerJourneyExperience';

export default class CreateCustomerJourneyExperience extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(CustomerJourneyExperience.table, (table) => {
      table.bigInteger(CustomerJourneyExperience.columnName('id')).primary().index();
      table.string('cobrand_deeplink_status').nullable().index();
      table.boolean('is_eligible_for_sbm_novio');
      table.boolean(CustomerJourneyExperience.columnName('isEligibleForYesNovio'));
      table.boolean('is_eligible_for_dcb_novio');
      table.string(CustomerJourneyExperience.columnName('yesNovioStatus')).index();
      table.string(CustomerJourneyExperience.columnName('sbmNovioStatus')).index();
      table.string(CustomerJourneyExperience.columnName('homeExperience')).index();
      table.string(CustomerJourneyExperience.columnName('novioCardExperience')).index();
      table.dateTime(CustomerJourneyExperience.columnName('createdAt')).notNullable().index();
      table.dateTime(CustomerJourneyExperience.columnName('updatedAt')).notNullable().index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(CustomerJourneyExperience.table);
  }
}
