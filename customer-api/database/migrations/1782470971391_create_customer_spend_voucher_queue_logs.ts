import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerSpendVoucherQueueLog from 'App/Models/CustomerSpendVoucherQueueLog';

export default class CreateCustomerSpendVoucherQueueLog extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(CustomerSpendVoucherQueueLog.table, (table) => {
      table.bigInteger(CustomerSpendVoucherQueueLog.columnName('id')).primary();
      table.bigInteger(CustomerSpendVoucherQueueLog.columnName('documentId')).notNullable();
      table.bigInteger(CustomerSpendVoucherQueueLog.columnName('adminId')).notNullable();
      table.boolean(CustomerSpendVoucherQueueLog.columnName('success')).notNullable().defaultTo(false);
      table.boolean(CustomerSpendVoucherQueueLog.columnName('isCompleted')).notNullable().defaultTo(false);
      table.boolean(CustomerSpendVoucherQueueLog.columnName('error')).notNullable().defaultTo(false);
      table.dateTime(CustomerSpendVoucherQueueLog.columnName('errorAt')).nullable();
      table.text(CustomerSpendVoucherQueueLog.columnName('errorDetails')).nullable();
      table.dateTime(CustomerSpendVoucherQueueLog.columnName('createdAt')).index();
      table.dateTime(CustomerSpendVoucherQueueLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(CustomerSpendVoucherQueueLog.table);
  }
}
