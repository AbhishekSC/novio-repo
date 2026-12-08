import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import DcbBurnRewardsRow from 'App/Models/DcbBurnRewardsRow';

export default class CreateDcbBurnRewardsRows extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(DcbBurnRewardsRow.table, (table) => {
      table.bigInteger(DcbBurnRewardsRow.columnName('id')).primary();
      table.string(DcbBurnRewardsRow.columnName('entityId'), 100).notNullable().index();
      table.bigInteger(DcbBurnRewardsRow.columnName('customerId')).unsigned().notNullable().index();
      table.integer(DcbBurnRewardsRow.columnName('rewardBurn')).notNullable();
      table.date(DcbBurnRewardsRow.columnName('burnDate')).notNullable().index();
      table.bigInteger(DcbBurnRewardsRow.columnName('rewardTransactionId')).unsigned().notNullable().index();
      table.bigInteger(DcbBurnRewardsRow.columnName('customerRewardId')).unsigned().index();
      table.bigInteger(DcbBurnRewardsRow.columnName('fileLogId')).unsigned().index();
      table.boolean(DcbBurnRewardsRow.columnName('includedInFile')).defaultTo(false).index();
      table.dateTime(DcbBurnRewardsRow.columnName('includedAt'));
      table.boolean(DcbBurnRewardsRow.columnName('uploadedToSftp')).defaultTo(false).index();
      table.dateTime(DcbBurnRewardsRow.columnName('uploadedAt'));

      table.dateTime(DcbBurnRewardsRow.columnName('createdAt')).notNullable().index();
      table.dateTime(DcbBurnRewardsRow.columnName('updatedAt')).notNullable().index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(DcbBurnRewardsRow.table);
  }
}
