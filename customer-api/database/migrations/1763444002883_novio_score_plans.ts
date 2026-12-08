import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import NovioScorePlan from 'App/Models/NovioScorePlan';

export default class CreateNovioScorePlans extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(NovioScorePlan.table, (table) => {
      table.string(NovioScorePlan.columnName('id'), 50).primary();
      table.string(NovioScorePlan.columnName('name')).notNullable();
      table.string(NovioScorePlan.columnName('type'), 50).notNullable().index();
      table.bigInteger(NovioScorePlan.columnName('rate')).notNullable();
      table.bigInteger(NovioScorePlan.columnName('discountedRate')).notNullable();
      table.boolean(NovioScorePlan.columnName('isPopular')).nullable();
      table.integer(NovioScorePlan.columnName('minScore')).nullable().index();
      table.integer(NovioScorePlan.columnName('maxScore')).nullable().index();
      table.boolean(NovioScorePlan.columnName('isActive')).nullable().index();
      table.boolean(NovioScorePlan.columnName('isPreSelected')).defaultTo(false);
      table.boolean(NovioScorePlan.columnName('isLimitedTimeOffer')).defaultTo(false);
      table.text(NovioScorePlan.columnName('description'));
      table.bigInteger(NovioScorePlan.columnName('validity')).nullable();
      table.boolean(NovioScorePlan.columnName('eligibleForNtc')).defaultTo(false);
      table.string(NovioScorePlan.columnName('ctaText'), 100).nullable();
      table.jsonb(NovioScorePlan.columnName('planDetails'));

      table.dateTime(NovioScorePlan.columnName('createdAt')).index();
      table.dateTime(NovioScorePlan.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(NovioScorePlan.table);
  }
}
