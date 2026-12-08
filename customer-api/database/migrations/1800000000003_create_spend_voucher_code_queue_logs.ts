import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import SpendVoucherCodeQueueLog from 'App/Models/SpendVoucherCodeQueueLog';

export default class extends BaseSchema {
  protected tableName = SpendVoucherCodeQueueLog.table;

  public async up(): Promise<void> {
    this.schema.createTable(this.tableName, (table) => {
      table.bigInteger(SpendVoucherCodeQueueLog.columnName('id')).primary();
      table.bigInteger(SpendVoucherCodeQueueLog.columnName('adminId')).notNullable().index();
      table.bigInteger(SpendVoucherCodeQueueLog.columnName('documentId')).notNullable().index();
      table.boolean(SpendVoucherCodeQueueLog.columnName('success')).notNullable().defaultTo(false).index();
      table.boolean(SpendVoucherCodeQueueLog.columnName('isCompleted')).notNullable().defaultTo(false).index();
      table.boolean(SpendVoucherCodeQueueLog.columnName('error')).notNullable().defaultTo(false).index();
      table.dateTime(SpendVoucherCodeQueueLog.columnName('errorAt')).nullable().index();
      table.text(SpendVoucherCodeQueueLog.columnName('errorDetails')).nullable();
      table.dateTime(SpendVoucherCodeQueueLog.columnName('createdAt')).index();
      table.dateTime(SpendVoucherCodeQueueLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(this.tableName);
  }
}
