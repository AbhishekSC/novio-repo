import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CleverTapRequestResponseLog from 'App/Models/CleverTapRequestResponseLog';

export default class CreatealterClevertapRequestResponseLogs extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(CleverTapRequestResponseLog.table, (table) => {
      table.bigInteger(CleverTapRequestResponseLog.columnName('responseTime'));
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(CleverTapRequestResponseLog.table, (table) => {
      table.dropColumn(CleverTapRequestResponseLog.columnName('responseTime'));
    });
  }
}
