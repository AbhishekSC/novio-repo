import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import NovioScorePlan from 'App/Models/NovioScorePlan';

export default class AlterNovioScorePlans extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(NovioScorePlan.table, (table) => {
      table.boolean(NovioScorePlan.columnName('eligibleForCardIssuedCustomer')).index();
      table.boolean(NovioScorePlan.columnName('includesVideoReport')).index();
      table.boolean(NovioScorePlan.columnName('includesPdfReport')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(NovioScorePlan.table, (table) => {
      table.dropColumn(NovioScorePlan.columnName('eligibleForCardIssuedCustomer'));
      table.dropColumn(NovioScorePlan.columnName('includesVideoReport'));
      table.dropColumn(NovioScorePlan.columnName('includesPdfReport'));
    });
  }
}
