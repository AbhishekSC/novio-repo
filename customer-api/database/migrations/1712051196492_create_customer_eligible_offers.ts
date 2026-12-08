import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerEligibleOffer from 'App/Models/CustomerEligibleOffer';

export default class CreateCustomerEligibleOffer extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(CustomerEligibleOffer.table, (table) => {
      table.bigInteger(CustomerEligibleOffer.columnName('id')).primary();
      table.bigInteger(CustomerEligibleOffer.columnName('customerId')).notNullable().index();
      table.string(CustomerEligibleOffer.columnName('specialOfferId')).notNullable().index();
      table.boolean(CustomerEligibleOffer.columnName('isAvailed')).defaultTo(false);
      table.string(CustomerEligibleOffer.columnName('offerStatus')).notNullable();

      table.dateTime(CustomerEligibleOffer.columnName('createdAt')).index();
      table.dateTime(CustomerEligibleOffer.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(CustomerEligibleOffer.table);
  }
}
