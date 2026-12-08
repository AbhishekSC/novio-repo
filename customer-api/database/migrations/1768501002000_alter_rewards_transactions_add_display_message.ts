import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import RewardsTransaction from 'App/Models/RewardsTransaction';

export default class AlterRewardsTransactionsAddDisplayMessage extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(RewardsTransaction.table, (table) => {
      table.string(RewardsTransaction.columnName('displayMessage')).nullable().index();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(RewardsTransaction.table, (table) => {
      table.dropColumn(RewardsTransaction.columnName('displayMessage'));
    });
  }
}
