import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerReview from 'App/Models/CustomerReview';

export default class CreateCustomerReview extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(CustomerReview.table, (table) => {
      table.bigInteger(CustomerReview.columnName('id')).primary();

      table.bigInteger(CustomerReview.columnName('customerId')).index();
      table.string(CustomerReview.columnName('entityName')).notNullable();
      table.string(CustomerReview.columnName('entityId'), 100).index().notNullable();
      table.integer(CustomerReview.columnName('rating'));
      table.string(CustomerReview.columnName('comment'));

      table.dateTime(CustomerReview.columnName('createdAt')).index();
      table.dateTime(CustomerReview.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(CustomerReview.table);
  }
}
