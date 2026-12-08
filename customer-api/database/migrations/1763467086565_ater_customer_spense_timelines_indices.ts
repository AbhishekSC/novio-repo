import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerSpenseTimeline from 'App/Models/CustomerSpenseTimeline';

export default class AlterCustomerSpenseTimelinesIndices extends BaseSchema {
  public async up(): Promise<void> {
    // Drop old index if exists
    this.schema.raw(`
      DROP INDEX IF EXISTS idx_event_category_is_summary_processed_partial
    `);

    // Create new partial index
    this.schema.raw(`
      CREATE INDEX tbl_customer_spense_timelines_ec_partial_index
      ON tbl_customer_spense_timelines (event_category)
      WHERE is_summary_processed = false
        AND event_category IS NOT NULL
    `);
  }

  public async down(): Promise<void> {
    // Drop newly created index
    this.schema.raw(`
      DROP INDEX IF EXISTS tbl_customer_spense_timelines_ec_partial_index
    `);

    this.schema.raw(`
      CREATE INDEX idx_event_category_is_summary_processed_partial 
      ON ${CustomerSpenseTimeline.table} 
      (${CustomerSpenseTimeline.columnName('eventCategory')}, ${CustomerSpenseTimeline.columnName(
        'isSummaryProcessed',
      )})
      WHERE ${CustomerSpenseTimeline.columnName('isSummaryProcessed')} = false
    `);
  }
}
