import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import QueryReport from 'App/Models/QueryReport';

export default class AlterQueryReportsAddPassword extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(QueryReport.table, (table) => {
      table.string(QueryReport.columnName('password'), 32).nullable();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(QueryReport.table, (table) => {
      table.dropColumn(QueryReport.columnName('password'));
    });
  }
}
