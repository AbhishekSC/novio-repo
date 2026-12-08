import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import ThriweRequestResponseLog from 'App/Models/ThriweRequestResponseLog';

export default class AlterThriweRequestResponseLogs extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(ThriweRequestResponseLog.table, (table) => {
      table.bigInteger(ThriweRequestResponseLog.columnName('customerValuePackId'));
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(ThriweRequestResponseLog.table, (table) => {
      table.dropColumn(ThriweRequestResponseLog.columnName('customerValuePackId'));
    });
  }
}
