import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerRewardsRequestResponseLog from 'App/Models/CustomerRewardsRequestResponseLog';

export default class AlterCustomerRewardsRequestResponseLogsAddXRequestId extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(CustomerRewardsRequestResponseLog.table, (table) => {
      table.jsonb(CustomerRewardsRequestResponseLog.columnName('meta')).nullable();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(CustomerRewardsRequestResponseLog.table, (table) => {
      table.dropColumn(CustomerRewardsRequestResponseLog.columnName('meta'));
    });
  }
}
