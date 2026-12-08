import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerSpendVoucherRow from 'App/Models/CustomerSpendVoucherRow';

export default class CreateCustomerSpendVoucherRow extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(CustomerSpendVoucherRow.table, (table) => {
      table.bigInteger(CustomerSpendVoucherRow.columnName('id')).primary();
      table.bigInteger(CustomerSpendVoucherRow.columnName('logId')).notNullable();
      table.string(CustomerSpendVoucherRow.columnName('customerCode'), 20).notNullable();
      table.string(CustomerSpendVoucherRow.columnName('isQualified'), 5).notNullable();
      table.string(CustomerSpendVoucherRow.columnName('voucherId'), 100).notNullable();
      table.string(CustomerSpendVoucherRow.columnName('benefitCode'), 100).notNullable();
      table.boolean(CustomerSpendVoucherRow.columnName('success'));
      table.boolean(CustomerSpendVoucherRow.columnName('error'));
      table.text(CustomerSpendVoucherRow.columnName('errorDetails'));
      table.dateTime(CustomerSpendVoucherRow.columnName('createdAt')).index();
      table.dateTime(CustomerSpendVoucherRow.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(CustomerSpendVoucherRow.table);
  }
}
