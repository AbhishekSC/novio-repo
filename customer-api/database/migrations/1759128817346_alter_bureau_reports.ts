import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import BureauReport from 'App/Models/BureauReport';

export default class AlterBureauReport extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(BureauReport.table, (table) => {
      table.string('pan', 10).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(BureauReport.table, (table) => {
      table.dropColumn('pan');
    });
  }
}
