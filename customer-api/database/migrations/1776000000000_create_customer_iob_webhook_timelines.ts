import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerIobWebhookTimeline from 'App/Models/CustomerIobWebhookTimeline';

export default class CreateCustomerIobWebhookTimelines extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(CustomerIobWebhookTimeline.table, (table) => {
      table.bigInteger(CustomerIobWebhookTimeline.columnName('id')).primary();
      table.bigInteger(CustomerIobWebhookTimeline.columnName('customerId')).index().notNullable();
      table.string(CustomerIobWebhookTimeline.columnName('eventName'), 100).index();
      table.jsonb(CustomerIobWebhookTimeline.columnName('response'));
      table.string(CustomerIobWebhookTimeline.columnName('status'));
      table.string(CustomerIobWebhookTimeline.columnName('subStatus'));
      table.string(CustomerIobWebhookTimeline.columnName('eventCategory'));
      table.datetime(CustomerIobWebhookTimeline.columnName('eventCreatedAt'));
      table.datetime(CustomerIobWebhookTimeline.columnName('createdAt')).index().notNullable();
      table.datetime(CustomerIobWebhookTimeline.columnName('updatedAt')).index().notNullable();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(CustomerIobWebhookTimeline.table);
  }
}
