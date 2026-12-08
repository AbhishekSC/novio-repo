import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerRegistration from 'App/Models/CustomerRegistration';

import CustomerRegistrationApiToken from 'App/Models/CustomerRegistrationApiToken';

export default class CreateCustomerRegistrationApiToken extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(CustomerRegistrationApiToken.table, (table) => {
      table.increments(CustomerRegistrationApiToken.columnName('id')).primary();
      table
        .bigInteger(CustomerRegistrationApiToken.columnName('customerRegistrationId'))
        .references('id')
        .inTable(CustomerRegistration.table)
        .onDelete('CASCADE');
      table.string(CustomerRegistrationApiToken.columnName('type'), 20).notNullable();
      table.string(CustomerRegistrationApiToken.columnName('token'), 64).notNullable();
      table.string(CustomerRegistrationApiToken.columnName('name'), 50).notNullable();

      table.timestamp(CustomerRegistrationApiToken.columnName('expiresAt'), { useTz: true }).nullable();
      table.timestamp(CustomerRegistrationApiToken.columnName('createdAt'), { useTz: true }).nullable();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(CustomerRegistrationApiToken.table);
  }
}
