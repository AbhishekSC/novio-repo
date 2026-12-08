import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import SbmCustomerOnboardingSummary from 'App/Models/SbmCustomerOnboardingSummary';

export default class AlterSbmCustomerOnboardingSummariesAddVkycStatusColumn extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(SbmCustomerOnboardingSummary.table, (table) => {
      table.string(SbmCustomerOnboardingSummary.columnName('vkycStatus')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(SbmCustomerOnboardingSummary.table, (table) => {
      table.dropColumn(SbmCustomerOnboardingSummary.columnName('vkycStatus'));
    });
  }
}
