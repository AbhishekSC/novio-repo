import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import YesBankCustomerActionLogs from 'App/Models/YesBankCustomerActionLogs';

export default class CreateYesBankCustomerActionLogs extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(YesBankCustomerActionLogs.table, (table) => {
      table.bigInteger(YesBankCustomerActionLogs.columnName('id')).primary();
      table.bigInteger(YesBankCustomerActionLogs.columnName('customerId')).index().notNullable();
      table.string(YesBankCustomerActionLogs.columnName('step')).notNullable();
      table.json(YesBankCustomerActionLogs.columnName('meta'));
      table.dateTime(YesBankCustomerActionLogs.columnName('createdAt')).index();
      table.dateTime(YesBankCustomerActionLogs.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(YesBankCustomerActionLogs.table);
  }
}
