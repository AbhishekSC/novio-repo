import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerDeepLinkJourneyExperience from 'App/Models/CustomerDeepLinkJourneyExperience';

export default class CreateCustomerDeepLinkJourneyExperience extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(CustomerDeepLinkJourneyExperience.table, (table) => {
      table.bigInteger(CustomerDeepLinkJourneyExperience.columnName('id')).primary();
      table.string(CustomerDeepLinkJourneyExperience.columnName('lender')).notNullable().index();
      table.string(CustomerDeepLinkJourneyExperience.columnName('status')).notNullable().index();
      table.string(CustomerDeepLinkJourneyExperience.columnName('homeExperience')).notNullable();
      table.string(CustomerDeepLinkJourneyExperience.columnName('novioCardExperience')).nullable();
      table.dateTime(CustomerDeepLinkJourneyExperience.columnName('createdAt')).notNullable().index();
      table.dateTime(CustomerDeepLinkJourneyExperience.columnName('updatedAt')).notNullable().index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(CustomerDeepLinkJourneyExperience.table);
  }
}
