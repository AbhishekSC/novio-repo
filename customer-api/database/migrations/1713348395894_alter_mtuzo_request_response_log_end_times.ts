import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import MtuzoRequestResponseLog from 'App/Models/MtuzoRequestResponseLog';

export default class AlterMtuzoRequestResponse extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(MtuzoRequestResponseLog.table, (table) => {
      table.decimal(MtuzoRequestResponseLog.columnName('responseTime'));
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(MtuzoRequestResponseLog.table, (table) => {
      table.dropColumn(MtuzoRequestResponseLog.columnName('responseTime'));
    });
  }
}
