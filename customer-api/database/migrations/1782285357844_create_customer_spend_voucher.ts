import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerSpendVoucher from 'App/Models/CustomerSpendVoucher';

export default class extends BaseSchema {
  protected tableName = CustomerSpendVoucher.table;

  public async up(): Promise<void> {
    this.schema.createTable(this.tableName, (table) => {
      table.bigInteger(CustomerSpendVoucher.columnName('id')).primary();
      table.bigInteger(CustomerSpendVoucher.columnName('customerId')).notNullable().index();
      table.string(CustomerSpendVoucher.columnName('spendVoucherMasterId'), 100).notNullable().index();
      table.string(CustomerSpendVoucher.columnName('benefitCode'), 100).nullable().index();
      table.boolean(CustomerSpendVoucher.columnName('isQualified')).index().defaultTo(false);
      table.date(CustomerSpendVoucher.columnName('startDate')).notNullable().index();
      table.date(CustomerSpendVoucher.columnName('endDate')).notNullable().index();
      table.dateTime(CustomerSpendVoucher.columnName('qualifiedAt')).nullable().index();
      table.date(CustomerSpendVoucher.columnName('expiryDate')).nullable().index();
      table.dateTime(CustomerSpendVoucher.columnName('claimedAt')).nullable().index();
      table.string(CustomerSpendVoucher.columnName('status'), 100).notNullable().index();
      table.string(CustomerSpendVoucher.columnName('voucherType'), 100).nullable().index();
      table.bigInteger(CustomerSpendVoucher.columnName('spendVoucherCodeId')).nullable().index();
      table.dateTime(CustomerSpendVoucher.columnName('createdAt')).index();
      table.dateTime(CustomerSpendVoucher.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(this.tableName);
  }
}
