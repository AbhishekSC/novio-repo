import CustomerUpiAccount from '#models/customer_upi_account';
import { BaseSchema } from '@adonisjs/lucid/schema';

export default class CreateCustomerUpiAccountsTable extends BaseSchema {
  async up(): Promise<void> {
    this.schema.createTable(CustomerUpiAccount.table, (table) => {
      table.string(CustomerUpiAccount.columnName('id')).primary();
      table.string(CustomerUpiAccount.columnName('novioCode')).index();
      table.string(CustomerUpiAccount.columnName('vpa')).index();
      table.string(CustomerUpiAccount.columnName('accountType'));
      table.string(CustomerUpiAccount.columnName('type'));
      table.boolean(CustomerUpiAccount.columnName('isPrimary'));
      table.boolean(CustomerUpiAccount.columnName('isNovioCard'));
      table.timestamp(CustomerUpiAccount.columnName('createdAt')).notNullable();
      table.timestamp(CustomerUpiAccount.columnName('updatedAt')).notNullable();
    });
  }

  async down(): Promise<void> {
    this.schema.dropTable(CustomerUpiAccount.table);
  }
}
