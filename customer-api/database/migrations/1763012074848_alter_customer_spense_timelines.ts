import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerSpenseTimeline from 'App/Models/CustomerSpenseTimeline';

export default class AlterCustomerSpenseTimeline extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(CustomerSpenseTimeline.table, (table) => {
      table.string(CustomerSpenseTimeline.columnName('eventCategory'), 50).index();
    });

    this.schema.raw(`
      CREATE INDEX idx_event_category_is_summary_processed_partial 
      ON ${CustomerSpenseTimeline.table} 
      (${CustomerSpenseTimeline.columnName('eventCategory')}, ${CustomerSpenseTimeline.columnName(
        'isSummaryProcessed',
      )})
      WHERE ${CustomerSpenseTimeline.columnName('isSummaryProcessed')} = false
    `);
  }

  public async down(): Promise<void> {
    this.schema.alterTable(CustomerSpenseTimeline.table, (table) => {
      table.dropColumn(CustomerSpenseTimeline.columnName('eventCategory'));
    });

    this.schema.raw(`DROP INDEX IF EXISTS idx_event_category_is_summary_processed_partial`);
  }
}
