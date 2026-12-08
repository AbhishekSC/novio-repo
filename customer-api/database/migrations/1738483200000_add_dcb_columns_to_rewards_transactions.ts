import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import RewardsTransaction from 'App/Models/RewardsTransaction';

export default class AddDcbColumnsToRewardsTransactions extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(RewardsTransaction.table, (table) => {
      table.string(RewardsTransaction.columnName('dcbTransactionId'), 100).index();
      table.string(RewardsTransaction.columnName('dcbEntityId'), 100).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(RewardsTransaction.table, (table) => {
      table.dropColumn(RewardsTransaction.columnName('dcbTransactionId'));
      table.dropColumn(RewardsTransaction.columnName('dcbEntityId'));
    });
  }
}
