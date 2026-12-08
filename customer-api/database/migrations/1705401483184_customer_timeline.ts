import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerTimeline from 'App/Models/CustomerTimeline';

export default class extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(CustomerTimeline.table, (table) => {
      table.bigInteger(CustomerTimeline.columnName('id')).primary();
      table.bigInteger(CustomerTimeline.columnName('customerRegistrationId')).nullable().index();
      table.bigInteger(CustomerTimeline.columnName('customerId')).nullable().index();
      table.string(CustomerTimeline.columnName('status'), 50).notNullable();
      table.bigInteger(CustomerTimeline.columnName('customerCreditCardId')).index();
      table.jsonb(CustomerTimeline.columnName('meta'));
      table.dateTime(CustomerTimeline.columnName('createdAt')).index();
      table.dateTime(CustomerTimeline.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(CustomerTimeline.table);
  }
}
