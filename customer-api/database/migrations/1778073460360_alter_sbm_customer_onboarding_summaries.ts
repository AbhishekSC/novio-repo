import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import SbmCustomerOnboardingSummary from 'App/Models/SbmCustomerOnboardingSummary';

export default class extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(SbmCustomerOnboardingSummary.table, (table) => {
      table.boolean(SbmCustomerOnboardingSummary.columnName('isPermanentRejected')).defaultTo(false).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(SbmCustomerOnboardingSummary.table, (table) => {
      table.dropColumn(SbmCustomerOnboardingSummary.columnName('isPermanentRejected'));
    });
  }
}
