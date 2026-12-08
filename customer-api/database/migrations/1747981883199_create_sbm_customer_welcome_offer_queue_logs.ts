import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import SbmCustomerWelcomeOfferQueueLog from 'App/Models/SbmCustomerWelcomeOfferQueueLog';

export default class CreateSbmWelcomeOfferQueueLog extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(SbmCustomerWelcomeOfferQueueLog.table, (table) => {
      table.bigInteger(SbmCustomerWelcomeOfferQueueLog.columnName('id')).primary();
      table.bigInteger(SbmCustomerWelcomeOfferQueueLog.columnName('documentId')).notNullable().index();
      table.bigInteger(SbmCustomerWelcomeOfferQueueLog.columnName('adminId')).notNullable().index();
      table.boolean(SbmCustomerWelcomeOfferQueueLog.columnName('success')).defaultTo(false);
      table.boolean(SbmCustomerWelcomeOfferQueueLog.columnName('isCompleted')).defaultTo(false);
      table.boolean(SbmCustomerWelcomeOfferQueueLog.columnName('error')).defaultTo(false);
      table.dateTime(SbmCustomerWelcomeOfferQueueLog.columnName('errorAt'));
      table.text(SbmCustomerWelcomeOfferQueueLog.columnName('errorDetails'));
      table.dateTime(SbmCustomerWelcomeOfferQueueLog.columnName('createdAt')).index();
      table.dateTime(SbmCustomerWelcomeOfferQueueLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(SbmCustomerWelcomeOfferQueueLog.table);
  }
}
