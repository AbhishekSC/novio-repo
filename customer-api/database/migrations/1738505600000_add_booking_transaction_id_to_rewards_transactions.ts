import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import RewardsTransaction from 'App/Models/RewardsTransaction';

export default class AddBookingTransactionIdToRewardsTransactions extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(RewardsTransaction.table, (table) => {
      table.bigInteger(RewardsTransaction.columnName('bookingTransactionId')).unique().index();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(RewardsTransaction.table, (table) => {
      table.dropColumn(RewardsTransaction.columnName('bookingTransactionId'));
    });
  }
}
