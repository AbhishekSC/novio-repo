import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import DcbTimeline from 'App/Models/DcbTimeline';

export default class AlterDcbTimeline extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(DcbTimeline.table, (table) => {
      table.boolean(DcbTimeline.columnName('isSummaryProcessed'));
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(DcbTimeline.table, (table) => {
      table.dropColumn(DcbTimeline.columnName('isSummaryProcessed'));
    });
  }
}
