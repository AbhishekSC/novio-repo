import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import BatchUpdate from 'App/Models/BatchUpdate';

export default class CreateBatchUpdateTable extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(BatchUpdate.table, (table) => {
      table.bigInteger(BatchUpdate.columnName('id')).primary();
      table.bigInteger(BatchUpdate.columnName('documentId')).notNullable().index();
      table.bigInteger(BatchUpdate.columnName('adminId')).notNullable().index();
      table.string(BatchUpdate.columnName('type')).notNullable();
      table.string(BatchUpdate.columnName('lenderId'));
      table.integer(BatchUpdate.columnName('totalCount'));
      table.integer(BatchUpdate.columnName('successCount'));
      table.integer(BatchUpdate.columnName('errorCount'));
      table.boolean(BatchUpdate.columnName('isComplete')).defaultTo(false);

      table.dateTime(BatchUpdate.columnName('createdAt')).index();
      table.dateTime(BatchUpdate.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(BatchUpdate.table);
  }
}
