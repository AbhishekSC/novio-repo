import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import RewardsSubTransaction from 'App/Models/RewardsSubTransaction';

export default class CreateRewardsSubTransaction extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(RewardsSubTransaction.table, (table) => {
      table.bigIncrements(RewardsSubTransaction.columnName('id')).primary();
      table.bigInteger(RewardsSubTransaction.columnName('customerId')).index();
      table.bigInteger(RewardsSubTransaction.columnName('bookingTransactionId')).index();
      table.bigInteger(RewardsSubTransaction.columnName('rewardsTransactionId')).notNullable().index();
      table.string(RewardsSubTransaction.columnName('type'), 50).notNullable().index();
      table.integer(RewardsSubTransaction.columnName('coins')).notNullable();
      table.string(RewardsSubTransaction.columnName('purpose'), 50).notNullable();
      table.string(RewardsSubTransaction.columnName('status'), 50).notNullable().index();
      table.string(RewardsSubTransaction.columnName('refundId'), 50).nullable().index();
      table.integer(RewardsSubTransaction.columnName('balanceBefore')).notNullable();
      table.integer(RewardsSubTransaction.columnName('balanceAfter')).notNullable();
      table.jsonb(RewardsSubTransaction.columnName('meta')).nullable();

      table.dateTime(RewardsSubTransaction.columnName('createdAt')).index();
      table.dateTime(RewardsSubTransaction.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(RewardsSubTransaction.table);
  }
}
