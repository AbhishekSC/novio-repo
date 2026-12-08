import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import RewardsTransaction from 'App/Models/RewardsTransaction';

export default class CreateRewardsTransaction extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(RewardsTransaction.table, (table) => {
      table.bigInteger(RewardsTransaction.columnName('id')).primary();
      table.bigInteger(RewardsTransaction.columnName('customerId')).notNullable().index();
      table.bigInteger(RewardsTransaction.columnName('transactionId')).index();
      table.string(RewardsTransaction.columnName('voucherId')).index();
      table.string(RewardsTransaction.columnName('type')).notNullable().index();
      table.string(RewardsTransaction.columnName('source')).index();
      table.integer(RewardsTransaction.columnName('amount'));
      table.integer(RewardsTransaction.columnName('coins')).notNullable();
      table.string(RewardsTransaction.columnName('status')).notNullable().index();
      table.integer(RewardsTransaction.columnName('balanceBefore')).notNullable().defaultTo(0);
      table.integer(RewardsTransaction.columnName('balanceAfter')).notNullable().defaultTo(0);
      table.string(RewardsTransaction.columnName('purpose')).notNullable().index();
      table.jsonb(RewardsTransaction.columnName('meta'));
      table.boolean(RewardsTransaction.columnName('isDeleted')).notNullable().defaultTo(false).index();
      table.date(RewardsTransaction.columnName('earnedDate')).index();

      table.dateTime(RewardsTransaction.columnName('createdAt')).index();
      table.dateTime(RewardsTransaction.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(RewardsTransaction.table);
  }
}
