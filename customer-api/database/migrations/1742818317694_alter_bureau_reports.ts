import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import BureauReport from 'App/Models/BureauReport';

export default class AlterBureauReport extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(BureauReport.table, (table) => {
      table.boolean(BureauReport.columnName('isCrif')).defaultTo(false);
      table.jsonb(BureauReport.columnName('meta')).nullable();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(BureauReport.table, (table) => {
      table.dropColumn(BureauReport.columnName('isCrif'));
      table.dropColumn(BureauReport.columnName('meta'));
    });
  }
}
