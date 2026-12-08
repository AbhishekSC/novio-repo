import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import BureauReport from 'App/Models/BureauReport';

export default class CreateBureauReport extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(BureauReport.table, (table) => {
      table.bigInteger(BureauReport.columnName('id')).primary();
      table.bigInteger(BureauReport.columnName('customerId')).notNullable().unique().index();
      table.jsonb(BureauReport.columnName('report'));
      table.integer('last_score_difference');
      table.dateTime(BureauReport.columnName('fetchDate')).index();
      table.dateTime(BureauReport.columnName('refreshDate')).index();
      table.string(BureauReport.columnName('type'), 30).defaultTo('BUREAU');
      table.dateTime(BureauReport.columnName('createdAt')).index();
      table.dateTime(BureauReport.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(BureauReport.table);
  }
}
