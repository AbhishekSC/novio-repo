import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import SbmCustomerWelcomeOfferBatchUpdateRow from 'App/Models/SbmCustomerWelcomeOfferBatchUpdateRow';

export default class CreateSbmCustomerWelcomeOfferBatchUpdateRow extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(SbmCustomerWelcomeOfferBatchUpdateRow.table, (table) => {
      table.bigInteger(SbmCustomerWelcomeOfferBatchUpdateRow.columnName('id')).primary();
      table.bigInteger(SbmCustomerWelcomeOfferBatchUpdateRow.columnName('logId')).index();
      table.string(SbmCustomerWelcomeOfferBatchUpdateRow.columnName('promoCode'));
      table.string(SbmCustomerWelcomeOfferBatchUpdateRow.columnName('offer'));
      table.string(SbmCustomerWelcomeOfferBatchUpdateRow.columnName('response'));
      table.boolean(SbmCustomerWelcomeOfferBatchUpdateRow.columnName('success')).defaultTo(false);
      table.boolean(SbmCustomerWelcomeOfferBatchUpdateRow.columnName('error')).defaultTo(false);
      table.dateTime(SbmCustomerWelcomeOfferBatchUpdateRow.columnName('createdAt')).index();
      table.dateTime(SbmCustomerWelcomeOfferBatchUpdateRow.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(SbmCustomerWelcomeOfferBatchUpdateRow.table);
  }
}
