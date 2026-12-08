import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerSpenseTimeline from 'App/Models/CustomerSpenseTimeline';

export default class AlterCustomerSpenseTimeline extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(CustomerSpenseTimeline.table, (table) => {
      table.boolean(CustomerSpenseTimeline.columnName('isSummaryProcessed')).index().defaultTo(false);
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(CustomerSpenseTimeline.table, (table) => {
      table.dropColumn(CustomerSpenseTimeline.columnName('isSummaryProcessed'));
    });
  }
}
