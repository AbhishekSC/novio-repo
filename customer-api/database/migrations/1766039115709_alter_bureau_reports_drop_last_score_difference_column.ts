import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import BureauReport from 'App/Models/BureauReport';

export default class AlterBureauReportDropLastScoreDifferenceColumn extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(BureauReport.table, (table) => {
      table.dropColumn('last_score_difference');
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(BureauReport.table, (table) => {
      table.integer('last_score_difference');
    });
  }
}
