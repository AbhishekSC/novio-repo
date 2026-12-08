import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import BookingTransaction from 'App/Models/BookingTransaction';
import DcbBurnRewardsRow from 'App/Models/DcbBurnRewardsRow';

export default class AlterBookingTransactions extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(BookingTransaction.table, (table) => {
      table.boolean(BookingTransaction.columnName('isSbmCoinUsageSynced')).index().defaultTo(false);
    });

    this.schema.alterTable(DcbBurnRewardsRow.table, (table) => {
      table.bigInteger(DcbBurnRewardsRow.columnName('bookingTransactionId')).nullable().index();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(BookingTransaction.table, (table) => {
      table.dropColumn(BookingTransaction.columnName('isSbmCoinUsageSynced'));
    });

    this.schema.alterTable(DcbBurnRewardsRow.table, (table) => {
      table.dropColumn(DcbBurnRewardsRow.columnName('bookingTransactionId'));
    });
  }
}
