import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerSpenseTimeline from 'App/Models/CustomerSpenseTimeline';

export default class AlterSpenseTimelineUpdateEventNameLength extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(CustomerSpenseTimeline.table, (table) => {
      table.string(CustomerSpenseTimeline.columnName('eventName'), 120).alter();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(CustomerSpenseTimeline.table, (table) => {
      table.string(CustomerSpenseTimeline.columnName('eventName'), 50).alter();
    });
  }
}
