import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import RewardsSummary from 'App/Models/RewardsSummary';

export default class CreateRewardsSummary extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(RewardsSummary.table, (table) => {
      table.bigInteger(RewardsSummary.columnName('id')).primary();
      table.bigInteger(RewardsSummary.columnName('customerId')).notNullable().index();
      table.string(RewardsSummary.columnName('type')).notNullable().index();
      table.string(RewardsSummary.columnName('source')).notNullable().index();
      table.integer(RewardsSummary.columnName('coins')).notNullable();
      table.integer(RewardsSummary.columnName('hold'));
      table.integer(RewardsSummary.columnName('spent'));
      table.integer(RewardsSummary.columnName('balance')).notNullable();
      table.string(RewardsSummary.columnName('status')).notNullable().index();
      table.dateTime(RewardsSummary.columnName('startDate')).index();
      table.dateTime(RewardsSummary.columnName('endDate')).index();

      table.dateTime(RewardsSummary.columnName('createdAt')).index();
      table.dateTime(RewardsSummary.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(RewardsSummary.table);
  }
}
