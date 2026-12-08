import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import RewardsTransactionBreakup from 'App/Models/RewardsTransactionBreakup';

export default class AlterRewardsTransactionBreakupsAddRefundedCoins extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(RewardsTransactionBreakup.table, (table) => {
      table.integer(RewardsTransactionBreakup.columnName('refundedCoins')).notNullable().defaultTo(0);
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(RewardsTransactionBreakup.table, (table) => {
      table.dropColumn(RewardsTransactionBreakup.columnName('refundedCoins'));
    });
  }
}
