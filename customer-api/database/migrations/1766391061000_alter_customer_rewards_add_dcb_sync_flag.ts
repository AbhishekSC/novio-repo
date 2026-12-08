import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerReward from 'App/Models/CustomerReward';

export default class AlterCustomerRewardsAddDcbSyncFlag extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(CustomerReward.table, (table) => {
      table.boolean(CustomerReward.columnName('isDcbCoinUsageSynced')).defaultTo(false).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(CustomerReward.table, (table) => {
      table.dropColumn(CustomerReward.columnName('isDcbCoinUsageSynced'));
    });
  }
}
