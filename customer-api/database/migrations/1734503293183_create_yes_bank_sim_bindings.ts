import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import YesBankSimBinding from 'App/Models/YesBankSimBinding';

export default class CreateYesBankSimBinding extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(YesBankSimBinding.table, (table) => {
      table.bigInteger(YesBankSimBinding.columnName('id')).primary();
      table.bigInteger(YesBankSimBinding.columnName('customerId')).index().notNullable();
      table.bigInteger(YesBankSimBinding.columnName('mobile')).notNullable();
      table.string(YesBankSimBinding.columnName('deviceId')).notNullable();
      table.dateTime(YesBankSimBinding.columnName('createdAt')).index();
      table.dateTime(YesBankSimBinding.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(YesBankSimBinding.table);
  }
}
