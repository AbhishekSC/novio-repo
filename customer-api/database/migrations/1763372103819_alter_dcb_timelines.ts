import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import DcbTimeline from 'App/Models/DcbTimeline';

export default class AlterDcbTimeline extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(DcbTimeline.table, (table) => {
      table.string(DcbTimeline.columnName('eventCategory'), 50).index();
    });

    this.schema.raw(`
      CREATE INDEX idx_event_category_is_summary_processed_partial 
      ON ${DcbTimeline.table} 
      (${DcbTimeline.columnName('eventCategory')}, ${DcbTimeline.columnName('isSummaryProcessed')})
      WHERE ${DcbTimeline.columnName('isSummaryProcessed')} = false
    `);
  }

  public async down(): Promise<void> {
    this.schema.alterTable(DcbTimeline.table, (table) => {
      table.dropColumn(DcbTimeline.columnName('eventCategory'));
    });

    this.schema.raw(`DROP INDEX IF EXISTS idx_event_category_is_summary_processed_partial`);
  }
}
