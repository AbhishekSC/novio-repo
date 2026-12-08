import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import SbmCustomerWelcomeOffer from 'App/Models/SbmCustomerWelcomeOffer';

export default class CreateSbmCustomerWelcomeOffer extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(SbmCustomerWelcomeOffer.table, (table) => {
      table.bigInteger(SbmCustomerWelcomeOffer.columnName('id')).primary();
      table.bigInteger(SbmCustomerWelcomeOffer.columnName('customerId')).index().unique();
      table.string(SbmCustomerWelcomeOffer.columnName('promoCode'), 100).index().unique();
      table.string(SbmCustomerWelcomeOffer.columnName('offer'), 30).index();
      table.boolean(SbmCustomerWelcomeOffer.columnName('isAssigned')).defaultTo(false).index();
      table.dateTime(SbmCustomerWelcomeOffer.columnName('offerSelectedDate'));
      table.dateTime(SbmCustomerWelcomeOffer.columnName('createdAt')).index();
      table.dateTime(SbmCustomerWelcomeOffer.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(SbmCustomerWelcomeOffer.table);
  }
}
