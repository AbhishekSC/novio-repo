import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import BureauReport from 'App/Models/BureauReport';

export default class CreateAlterBureauReports extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(BureauReport.table, (table) => {
      table.boolean(BureauReport.columnName('consent'));
      table.dateTime(BureauReport.columnName('consentDate')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(BureauReport.table, (table) => {
      table.dropColumn(BureauReport.columnName('consent'));
      table.dropColumn(BureauReport.columnName('consentDate'));
    });
  }
}
