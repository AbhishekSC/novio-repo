import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import BureauRequestResponseLog from 'App/Models/BureauRequestResponseLog';

export default class AlterBureauRequestResponseLog extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(BureauRequestResponseLog.table, (table) => {
      table.boolean(BureauRequestResponseLog.columnName('isCrif')).defaultTo(false);
      table.jsonb(BureauRequestResponseLog.columnName('meta')).nullable();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(BureauRequestResponseLog.table, (table) => {
      table.dropColumn(BureauRequestResponseLog.columnName('isCrif'));
      table.dropColumn(BureauRequestResponseLog.columnName('meta'));
    });
  }
}
