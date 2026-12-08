import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerSpenseTimeline from 'App/Models/CustomerSpenseTimeline';

export default class CreateCustomerSpenseTimeline extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(CustomerSpenseTimeline.table, (table) => {
      table.bigInteger(CustomerSpenseTimeline.columnName('id')).primary();
      table.bigInteger(CustomerSpenseTimeline.columnName('customerId')).index().notNullable();
      table.string(CustomerSpenseTimeline.columnName('eventName'), 50).index();
      table.jsonb(CustomerSpenseTimeline.columnName('response'));
      table.string(CustomerSpenseTimeline.columnName('status'));
      table.string(CustomerSpenseTimeline.columnName('subStatus'));
      table.datetime(CustomerSpenseTimeline.columnName('createdAt')).index().notNullable();
      table.datetime(CustomerSpenseTimeline.columnName('updatedAt')).index().notNullable();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(CustomerSpenseTimeline.table);
  }
}
