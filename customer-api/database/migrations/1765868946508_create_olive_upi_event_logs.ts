import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import OliveUpiEventLog from 'App/Models/OliveUpiEventLog';

export default class CreateOliveUpiEventLogs extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(OliveUpiEventLog.table, (table) => {
      table.bigInteger(OliveUpiEventLog.columnName('id')).primary();
      table.bigInteger(OliveUpiEventLog.columnName('customerId')).index();
      table.string(OliveUpiEventLog.columnName('eventName')).index();
      table.jsonb(OliveUpiEventLog.columnName('eventData'));
      table.string(OliveUpiEventLog.columnName('mode'));
      table.timestamp(OliveUpiEventLog.columnName('createdAt')).index();
      table.timestamp(OliveUpiEventLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(OliveUpiEventLog.table);
  }
}
