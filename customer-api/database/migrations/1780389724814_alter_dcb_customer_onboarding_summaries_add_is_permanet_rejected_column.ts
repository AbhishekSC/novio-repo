import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import DcbCustomerOnboardingSummary from 'App/Models/DcbCustomerOnboardingSummary';

export default class AlterDcbCustomerOnboardingSummariesAddIsPermanetRejected extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(DcbCustomerOnboardingSummary.table, (table) => {
      table.boolean(DcbCustomerOnboardingSummary.columnName('isPermanentRejected')).defaultTo(false).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(DcbCustomerOnboardingSummary.table, (table) => {
      table.dropColumn(DcbCustomerOnboardingSummary.columnName('isPermanentRejected'));
    });
  }
}
