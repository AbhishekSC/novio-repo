import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import BatchUpdateLog from 'App/Models/BatchUpdateLog';

export default class CreateBatchUpdateLogTable extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(BatchUpdateLog.table, (table) => {
      table.bigInteger(BatchUpdateLog.columnName('id')).primary();
      table.bigInteger(BatchUpdateLog.columnName('batchId')).notNullable().index();
      table.bigInteger(BatchUpdateLog.columnName('documentId')).notNullable().index();
      table.bigInteger(BatchUpdateLog.columnName('adminId')).notNullable().index();

      table.boolean(BatchUpdateLog.columnName('success')).defaultTo(false);
      table.boolean(BatchUpdateLog.columnName('error')).defaultTo(false);
      table.dateTime(BatchUpdateLog.columnName('errorAt')).index();
      table.text(BatchUpdateLog.columnName('errorDetails'));

      table.dateTime(BatchUpdateLog.columnName('createdAt')).index();
      table.dateTime(BatchUpdateLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(BatchUpdateLog.table);
  }
}
