import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import RewardRedemptionBlockList from 'App/Models/RewardRedemptionBlockList';

export default class CreateRewardRedemptionBlockList extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(RewardRedemptionBlockList.table, (table) => {
      table.bigInteger(RewardRedemptionBlockList.columnName('id')).primary();
      table.bigInteger(RewardRedemptionBlockList.columnName('customerId')).notNullable().index();
      table.string(RewardRedemptionBlockList.columnName('reason'));
      table.timestamp(RewardRedemptionBlockList.columnName('createdAt')).index();
      table.timestamp(RewardRedemptionBlockList.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(RewardRedemptionBlockList.table);
  }
}
