import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import SpendVoucherCodeRow from 'App/Models/SpendVoucherCodeRow';

export default class CreateSpendVoucherCodeRow extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(SpendVoucherCodeRow.table, (table) => {
      table.bigInteger(SpendVoucherCodeRow.columnName('id')).primary();
      table.bigInteger(SpendVoucherCodeRow.columnName('logId')).notNullable();
      table.string(SpendVoucherCodeRow.columnName('voucherId'), 100).notNullable();
      table.string(SpendVoucherCodeRow.columnName('voucherCode'), 100).notNullable();
      table.string(SpendVoucherCodeRow.columnName('vendorName'), 100).notNullable().index();
      table.string(SpendVoucherCodeRow.columnName('expiryDate'), 100).notNullable().index();
      table.boolean(SpendVoucherCodeRow.columnName('success')).notNullable().defaultTo(false).index();
      table.boolean(SpendVoucherCodeRow.columnName('error')).notNullable().defaultTo(false).index();
      table.text(SpendVoucherCodeRow.columnName('errorDetails')).nullable();
      table.dateTime(SpendVoucherCodeRow.columnName('createdAt')).index();
      table.dateTime(SpendVoucherCodeRow.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(SpendVoucherCodeRow.table);
  }
}
