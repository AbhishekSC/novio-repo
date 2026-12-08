import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import RewardsTransaction from 'App/Models/RewardsTransaction';

export default class AlterRewardsTransactionsAddUpiTransactionId extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(RewardsTransaction.table, (table) => {
      table.string(RewardsTransaction.columnName('upiTransactionId'));
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(RewardsTransaction.table, (table) => {
      table.dropColumn(RewardsTransaction.columnName('upiTransactionId'));
    });
  }
}
