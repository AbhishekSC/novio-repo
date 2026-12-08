import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import BureauReport from 'App/Models/BureauReport';

export default class AlterBureauReport extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(BureauReport.table, (table) => {
      table.string(BureauReport.columnName('createdFrom'), 20).notNullable().defaultTo('CUSTOMER');
    });

    this.schema.alterTable(BureauReport.table, (table) => {
      table.string(BureauReport.columnName('createdFrom'), 20).notNullable().alter();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(BureauReport.table, (table) => {
      table.dropColumn(BureauReport.columnName('createdFrom'));
    });
  }
}
