import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import NovioScorePlan from 'App/Models/NovioScorePlan';
import CustomerNovioScorePlan from 'App/Models/CustomerNovioScorePlan';

export default class AddSpendColumnsToNovioScorePlans extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(NovioScorePlan.table, (table) => {
      table.integer(NovioScorePlan.columnName('freeMonths')).nullable().defaultTo(null);
      table.integer(NovioScorePlan.columnName('fdAmount')).nullable().defaultTo(null);
      table.boolean(NovioScorePlan.columnName('eligibleForUpi')).nullable().defaultTo(false);
      table.boolean(NovioScorePlan.columnName('eligibleForNewCustomer')).nullable().defaultTo(false);
    });
    await this.raw(
      `CREATE INDEX ${CustomerNovioScorePlan.table}_meta_has_used_free_months_index ON ${
        CustomerNovioScorePlan.table
      } ((${CustomerNovioScorePlan.columnName('meta')} ->> 'hasUsedFreeMonths'))`,
    );
    await this.raw(
      `CREATE INDEX ${CustomerNovioScorePlan.table}_meta_free_subscriptions_used_index ON ${
        CustomerNovioScorePlan.table
      } ((${CustomerNovioScorePlan.columnName('meta')} ->> 'freeSubscriptionsUsed'))`,
    );
  }

  public async down(): Promise<void> {
    this.schema.alterTable(NovioScorePlan.table, (table) => {
      table.dropColumn(NovioScorePlan.columnName('freeMonths'));
      table.dropColumn(NovioScorePlan.columnName('fdAmount'));
      table.dropColumn(NovioScorePlan.columnName('eligibleForUpi'));
      table.dropColumn(NovioScorePlan.columnName('eligibleForNewCustomer'));
    });
    await this.raw(`DROP INDEX ${CustomerNovioScorePlan.table}_meta_has_used_free_months_index`);
    await this.raw(`DROP INDEX ${CustomerNovioScorePlan.table}_meta_free_subscriptions_used_index`);
  }
}
