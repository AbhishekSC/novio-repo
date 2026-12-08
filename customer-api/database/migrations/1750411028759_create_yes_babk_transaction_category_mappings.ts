import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import YesBankTransactionCategoryMapping from 'App/Models/YesBankTransactionCategoryMapping';

export default class CreateYesBankTransactionCategoryMapping extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(YesBankTransactionCategoryMapping.table, (table) => {
      table.bigInteger(YesBankTransactionCategoryMapping.columnName('id')).primary();
      table.string(YesBankTransactionCategoryMapping.columnName('code')).notNullable();
      table.string(YesBankTransactionCategoryMapping.columnName('description')).notNullable();
      table.string(YesBankTransactionCategoryMapping.columnName('type')).notNullable();
      table.string(YesBankTransactionCategoryMapping.columnName('icon')).notNullable();

      table.dateTime(YesBankTransactionCategoryMapping.columnName('createdAt')).index();
      table.dateTime(YesBankTransactionCategoryMapping.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(YesBankTransactionCategoryMapping.table);
  }
}
