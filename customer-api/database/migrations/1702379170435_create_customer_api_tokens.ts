import BaseSchema from '@ioc:Adonis/Lucid/Schema';

import CustomerApiToken from 'App/Models/CustomerApiToken';
import Mobile from 'App/Models/Mobile';

export default class CreateCustomerApiToken extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(CustomerApiToken.table, (table) => {
      table.increments(CustomerApiToken.columnName('id')).primary();
      table
        .bigInteger(CustomerApiToken.columnName('mobileId'))
        .references('id')
        .inTable(Mobile.table)
        .onDelete('CASCADE');
      table.string(CustomerApiToken.columnName('type'), 20).notNullable();
      table.string(CustomerApiToken.columnName('token'), 64).notNullable();
      table.string(CustomerApiToken.columnName('name'), 50).notNullable();

      table.timestamp(CustomerApiToken.columnName('expiresAt'), { useTz: true }).nullable();
      table.timestamp(CustomerApiToken.columnName('createdAt'), { useTz: true }).nullable();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(CustomerApiToken.table);
  }
}
