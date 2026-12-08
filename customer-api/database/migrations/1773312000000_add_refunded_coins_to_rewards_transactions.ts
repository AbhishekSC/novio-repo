import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import RewardsTransaction from 'App/Models/RewardsTransaction';

export default class AddRefundedCoinsToRewardsTransactions extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(RewardsTransaction.table, (table) => {
      table.integer(RewardsTransaction.columnName('refundedCoins')).notNullable().defaultTo(0);
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(RewardsTransaction.table, (table) => {
      table.dropColumn(RewardsTransaction.columnName('refundedCoins'));
    });
  }
}
