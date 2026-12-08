import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import RewardsSummary from 'App/Models/RewardsSummary';

export default class AlterRewardsSummaries extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(RewardsSummary.table, (table) => {
      table.index(RewardsSummary.columnName('balance'));
      table.integer(RewardsSummary.columnName('balance')).notNullable().defaultTo(0).alter();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(RewardsSummary.table, (table) => {
      table.dropIndex(RewardsSummary.columnName('balance'));
      table.integer(RewardsSummary.columnName('balance')).notNullable().alter();
    });
  }
}
