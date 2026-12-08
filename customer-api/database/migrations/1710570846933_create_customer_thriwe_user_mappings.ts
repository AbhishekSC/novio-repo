import BaseSchema from '@ioc:Adonis/Lucid/Schema';

import CustomerThriweUserMapping from 'App/Models/CustomerThriweUserMapping';

export default class CreateCustomerThriweUserMapping extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(CustomerThriweUserMapping.table, (table) => {
      table.bigInteger(CustomerThriweUserMapping.columnName('id')).primary();
      table.bigInteger(CustomerThriweUserMapping.columnName('customerId')).index().notNullable();
      table.string(CustomerThriweUserMapping.columnName('userId')).index().notNullable();

      table.dateTime(CustomerThriweUserMapping.columnName('createdAt')).index();
      table.dateTime(CustomerThriweUserMapping.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(CustomerThriweUserMapping.table);
  }
}
