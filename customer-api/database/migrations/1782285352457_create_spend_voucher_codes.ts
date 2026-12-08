import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import SpendVoucherCode from 'App/Models/SpendVoucherCode';

export default class extends BaseSchema {
  protected tableName = SpendVoucherCode.table;

  public async up(): Promise<void> {
    this.schema.createTable(this.tableName, (table) => {
      table.bigInteger(SpendVoucherCode.columnName('id')).primary();
      table.string(SpendVoucherCode.columnName('spendVoucherMasterId'), 100).notNullable().index();
      table.string(SpendVoucherCode.columnName('voucherCode'), 100).notNullable().unique();
      table.string(SpendVoucherCode.columnName('vendorName'), 100).notNullable().index();
      table.date(SpendVoucherCode.columnName('vendorExpiryDate')).notNullable().index();
      table.string(SpendVoucherCode.columnName('status'), 100).notNullable().index();
      table.bigInteger(SpendVoucherCode.columnName('assignedCustomerId')).nullable().index();
      table.dateTime(SpendVoucherCode.columnName('assignedAt')).nullable().index();
      table.dateTime(SpendVoucherCode.columnName('createdAt')).index();
      table.dateTime(SpendVoucherCode.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(this.tableName);
  }
}
