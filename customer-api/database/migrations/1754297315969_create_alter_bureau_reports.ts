import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import BureauReport from 'App/Models/BureauReport';

export default class CreateAlterBureauReports extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(BureauReport.table, (table) => {
      table.setNullable(BureauReport.columnName('createdFrom'));
    });
  }
}
