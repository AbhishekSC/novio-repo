import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import OnboardingJourney from 'App/Models/OnboardingJourney';

export default class CreateOnboardingJourney extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(OnboardingJourney.table, (table) => {
      table.bigInteger(OnboardingJourney.columnName('id')).primary();
      table.string(OnboardingJourney.columnName('journeyType')).notNullable().index();
      table.string(OnboardingJourney.columnName('screen')).notNullable().index();
      table.string(OnboardingJourney.columnName('image')).nullable();
      table.string(OnboardingJourney.columnName('header')).nullable();
      table.integer(OnboardingJourney.columnName('order')).nullable().index();
      table.boolean(OnboardingJourney.columnName('clearCache'));
      table.dateTime(OnboardingJourney.columnName('createdAt')).index();
      table.dateTime(OnboardingJourney.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(OnboardingJourney.table);
  }
}
