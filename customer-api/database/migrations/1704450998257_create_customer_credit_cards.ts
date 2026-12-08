import BaseSchema from '@ioc:Adonis/Lucid/Schema';

import CustomerCreditCard from 'App/Models/CustomerCreditCard';

export default class CreateCustomerCreditCard extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(CustomerCreditCard.table, (table) => {
      table.bigInteger(CustomerCreditCard.columnName('id')).primary();
      table.bigInteger(CustomerCreditCard.columnName('customerId')).notNullable();
      table.string(CustomerCreditCard.columnName('lenderId'), 50).notNullable();
      table.string(CustomerCreditCard.columnName('creditCardVariantId'));
      table.string(CustomerCreditCard.columnName('creditCardNetworkId'));
      table.boolean(CustomerCreditCard.columnName('isVerified')).notNullable().defaultTo(false);
      table.boolean(CustomerCreditCard.columnName('isDeleted')).notNullable().defaultTo(false);
      table.jsonb(CustomerCreditCard.columnName('meta'));
      table.dateTime(CustomerCreditCard.columnName('createdAt')).index();
      table.dateTime(CustomerCreditCard.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(CustomerCreditCard.table);
  }
}
