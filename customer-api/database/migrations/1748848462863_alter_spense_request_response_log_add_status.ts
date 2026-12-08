import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import SpenseRequestResponseLog from 'App/Models/SpenseRequestResponseLog';

export default class AlterSpenseRequestResponseLogAddStatus extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(SpenseRequestResponseLog.table, (table) => {
      table.string(SpenseRequestResponseLog.columnName('status'));
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(SpenseRequestResponseLog.table, (table) => {
      table.dropColumn(SpenseRequestResponseLog.columnName('status'));
    });
  }
}
