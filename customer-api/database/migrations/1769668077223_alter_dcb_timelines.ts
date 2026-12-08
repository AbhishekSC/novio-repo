import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import DcbTimeline from 'App/Models/DcbTimeline';

export default class AlterDcbTimelines extends BaseSchema {
  public async up(): Promise<void> {
    await this.schema.alterTable(DcbTimeline.table, (table) => {
      table.boolean(DcbTimeline.columnName('isSummaryProcessed')).defaultTo(false).alter();
    });

    await this.schema.raw(`
      UPDATE ${DcbTimeline.table}
      SET ${DcbTimeline.columnName('isSummaryProcessed')} = false
      Where ${DcbTimeline.columnName('isSummaryProcessed')} IS NULL
    `);
  }

  public async down(): Promise<void> {
    await this.schema.alterTable(DcbTimeline.table, (table) => {
      table.boolean(DcbTimeline.columnName('isSummaryProcessed')).nullable().defaultTo(null).alter();
    });
  }
}
