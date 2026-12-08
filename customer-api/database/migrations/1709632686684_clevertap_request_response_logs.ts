import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CleverTapRequestResponseLog from 'App/Models/CleverTapRequestResponseLog';

export default class CleverTapRequestResponseLogs extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(CleverTapRequestResponseLog.table, (table) => {
      table.bigInteger(CleverTapRequestResponseLog.columnName('id')).primary();
      table.string(CleverTapRequestResponseLog.columnName('step')).index();
      table.string(CleverTapRequestResponseLog.columnName('type'));
      table.bigInteger(CleverTapRequestResponseLog.columnName('customerId')).index();
      table.jsonb(CleverTapRequestResponseLog.columnName('request'));
      table.text(CleverTapRequestResponseLog.columnName('requestRaw'));
      table.jsonb(CleverTapRequestResponseLog.columnName('response'));
      table.text(CleverTapRequestResponseLog.columnName('responseRaw'));
      table.jsonb(CleverTapRequestResponseLog.columnName('errorDetails'));
      table.dateTime(CleverTapRequestResponseLog.columnName('createdAt')).index();
      table.dateTime(CleverTapRequestResponseLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(CleverTapRequestResponseLog.table);
  }
}
