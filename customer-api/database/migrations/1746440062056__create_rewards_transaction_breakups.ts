import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import RewardsTransactionBreakup from 'App/Models/RewardsTransactionBreakup';

export default class CreateRewardsTransactionBreakup extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(RewardsTransactionBreakup.table, (table) => {
      table.bigInteger(RewardsTransactionBreakup.columnName('id')).primary();
      table.bigInteger(RewardsTransactionBreakup.columnName('rewardsTransactionId')).notNullable().index();
      table.bigInteger(RewardsTransactionBreakup.columnName('rewardsSummaryId')).notNullable().index();
      table.integer(RewardsTransactionBreakup.columnName('coins')).notNullable();
      table.boolean(RewardsTransactionBreakup.columnName('isDeleted')).notNullable().defaultTo(false).index();
      table.dateTime(RewardsTransactionBreakup.columnName('createdAt')).index();
      table.dateTime(RewardsTransactionBreakup.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(RewardsTransactionBreakup.table);
  }
}
