import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import DcbEarnedRewardsRow from 'App/Models/DcbEarnedRewardsRow';

export default class CreateDcbEarnedRewardsRows extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(DcbEarnedRewardsRow.table, (table) => {
      table.bigInteger(DcbEarnedRewardsRow.columnName('id')).primary();
      table.bigInteger(DcbEarnedRewardsRow.columnName('dcbEarnedRewardsQueueLogId')).unsigned().notNullable().index();
      table.bigInteger(DcbEarnedRewardsRow.columnName('fileLogId')).unsigned().nullable().index();
      table.integer(DcbEarnedRewardsRow.columnName('rowNumber')).notNullable();

      // Raw data from Excel (exactly as received) - stored as text to preserve original values
      table.text(DcbEarnedRewardsRow.columnName('transactionId')).notNullable().index();
      table.text(DcbEarnedRewardsRow.columnName('entityId')).notNullable().index();
      table.text(DcbEarnedRewardsRow.columnName('fromDateTime')).notNullable();
      table.text(DcbEarnedRewardsRow.columnName('toDateTime')).notNullable();
      table.text(DcbEarnedRewardsRow.columnName('pointsEarned')).notNullable();
      table.text(DcbEarnedRewardsRow.columnName('reportingDate')).notNullable();
      table.boolean(DcbEarnedRewardsRow.columnName('isValid')).defaultTo(true).index();
      table.jsonb(DcbEarnedRewardsRow.columnName('validationErrors'));
      table.string(DcbEarnedRewardsRow.columnName('processingStatus'), 50).index();
      table.text(DcbEarnedRewardsRow.columnName('processingError')).nullable();
      table.dateTime(DcbEarnedRewardsRow.columnName('processedAt')).nullable();

      table.dateTime(DcbEarnedRewardsRow.columnName('createdAt')).notNullable().index();
      table.dateTime(DcbEarnedRewardsRow.columnName('updatedAt')).notNullable().index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(DcbEarnedRewardsRow.table);
  }
}
