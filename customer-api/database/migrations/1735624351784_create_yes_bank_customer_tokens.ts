import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import YesBankCustomerDetail from 'App/Models/YesBankCustomerDetail';
import YesBankCustomerToken from 'App/Models/YesBankCustomerToken';

export default class CreateYesBankCustomerTokens extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(YesBankCustomerToken.table, (table) => {
      table.bigInteger(YesBankCustomerToken.columnName('id')).primary();

      table
        .bigInteger(YesBankCustomerToken.columnName('yesBankCustomerDetailId'))
        .notNullable()
        .references('id')
        .inTable(YesBankCustomerDetail.table)
        .onDelete('CASCADE');
      table.string(YesBankCustomerToken.columnName('type')).notNullable();
      table.string(YesBankCustomerToken.columnName('token')).notNullable();

      table.timestamp(YesBankCustomerToken.columnName('expiresAt'), { useTz: true }).nullable();
      table.timestamp(YesBankCustomerToken.columnName('createdAt'), { useTz: true }).nullable();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(YesBankCustomerToken.table);
  }
}
