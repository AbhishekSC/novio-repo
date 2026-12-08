import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import BureauReportQueueLog from 'App/Models/BureauReportQueueLog';

export default class extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(BureauReportQueueLog.table, (table) => {
      table.boolean(BureauReportQueueLog.columnName('isRefresh')).defaultTo(false);
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(BureauReportQueueLog.table, (table) => {
      table.dropColumn(BureauReportQueueLog.columnName('isRefresh'));
    });
  }
}
