import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerJourneyExperience from 'App/Models/CustomerJourneyExperience';

export default class AlterCustomerJourneyExperiences extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(CustomerJourneyExperience.table, (table) => {
      table.dropColumn('cobrand_deeplink_status');
      table.dropColumn('is_eligible_for_sbm_novio');
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(CustomerJourneyExperience.table, (table) => {
      table.string('cobrand_deeplink_status');
      table.boolean('is_eligible_for_sbm_novio');
    });
  }
}
