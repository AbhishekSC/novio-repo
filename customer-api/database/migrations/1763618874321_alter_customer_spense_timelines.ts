import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerSpenseTimeline from 'App/Models/CustomerSpenseTimeline';

export default class AlterCustomerSpenseTimelines extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(CustomerSpenseTimeline.table, (table) => {
      table.dateTime(CustomerSpenseTimeline.columnName('eventCreatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(CustomerSpenseTimeline.table, (table) => {
      table.dropColumn(CustomerSpenseTimeline.columnName('eventCreatedAt'));
    });
  }
}
