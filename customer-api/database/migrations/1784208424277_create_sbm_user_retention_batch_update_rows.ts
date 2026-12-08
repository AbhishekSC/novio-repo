import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import SbmUserRetentionBatchUpdateRow from 'App/Models/SbmUserRetentionBatchUpdateRow';

export default class CreateSbmUserRetentionBatchUpdateRows extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(SbmUserRetentionBatchUpdateRow.table, (table) => {
      table.bigInteger(SbmUserRetentionBatchUpdateRow.columnName('id')).primary();
      table.bigInteger(SbmUserRetentionBatchUpdateRow.columnName('logId')).index().notNullable();
      table.string(SbmUserRetentionBatchUpdateRow.columnName('customerCode'));
      table.string(SbmUserRetentionBatchUpdateRow.columnName('srNumber'));
      table.string(SbmUserRetentionBatchUpdateRow.columnName('description'));
      table.string(SbmUserRetentionBatchUpdateRow.columnName('response'));
      table.boolean(SbmUserRetentionBatchUpdateRow.columnName('success')).defaultTo(false);
      table.boolean(SbmUserRetentionBatchUpdateRow.columnName('error')).defaultTo(false);
      table.string(SbmUserRetentionBatchUpdateRow.columnName('errorType')).nullable();
      table.integer(SbmUserRetentionBatchUpdateRow.columnName('retryCount')).defaultTo(0);

      table.dateTime(SbmUserRetentionBatchUpdateRow.columnName('createdAt')).index();
      table.dateTime(SbmUserRetentionBatchUpdateRow.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(SbmUserRetentionBatchUpdateRow.table);
  }
}
