import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerSplashScreen from 'App/Models/CustomerSplashScreen';

export default class CreateCustomerSplashScreen extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(CustomerSplashScreen.table, (table) => {
      table.string(CustomerSplashScreen.columnName('id')).primary();
      table.string(CustomerSplashScreen.columnName('name'), 100).notNullable().unique();
      table.string(CustomerSplashScreen.columnName('type'), 100).notNullable().index();
      table.string(CustomerSplashScreen.columnName('url')).notNullable();
      table.integer(CustomerSplashScreen.columnName('duration')).notNullable();
      table.boolean(CustomerSplashScreen.columnName('isActive')).notNullable();
      table.dateTime(CustomerSplashScreen.columnName('startDate')).nullable().index();
      table.dateTime(CustomerSplashScreen.columnName('endDate')).nullable().index();
      table.dateTime(CustomerSplashScreen.columnName('createdAt')).index();
      table.dateTime(CustomerSplashScreen.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(CustomerSplashScreen.table);
  }
}
