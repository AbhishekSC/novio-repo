import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import IobQueueLog from 'App/Models/IobQueueLog';

export default class AlterIobQueueLogsAddParams extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(IobQueueLog.table, (table) => {
      table.jsonb(IobQueueLog.columnName('params')).nullable();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(IobQueueLog.table, (table) => {
      table.dropColumn(IobQueueLog.columnName('params'));
    });
  }
}
