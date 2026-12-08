import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import SbmHeadlessEventLog from 'App/Models/SbmHeadlessEventLog';

export default class CreateSbmHeadlessEventLogs extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(SbmHeadlessEventLog.table, (table) => {
      table.string(SbmHeadlessEventLog.columnName('id')).primary();
      table.bigInteger(SbmHeadlessEventLog.columnName('customerId')).index();
      table.string(SbmHeadlessEventLog.columnName('eventName')).index();
      table.jsonb(SbmHeadlessEventLog.columnName('eventData'));
      table.timestamp(SbmHeadlessEventLog.columnName('createdAt')).index();
      table.timestamp(SbmHeadlessEventLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(SbmHeadlessEventLog.table);
  }
}
