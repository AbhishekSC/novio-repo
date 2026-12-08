import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import QueryReport from 'App/Models/QueryReport';

export default class QueryReports extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(QueryReport.table, (table) => {
      table.string(QueryReport.columnName('id'), 100).primary();
      table.string(QueryReport.columnName('cron'), 50).notNullable();
      table.text(QueryReport.columnName('query')).notNullable();
      table.text(QueryReport.columnName('recipients')).notNullable();
      table.text(QueryReport.columnName('subject')).notNullable();
      table.text(QueryReport.columnName('text')).notNullable();
      table.boolean(QueryReport.columnName('isActive')).notNullable();
      table.dateTime(QueryReport.columnName('startDate')).notNullable();
      table.dateTime(QueryReport.columnName('endDate')).notNullable();

      table.dateTime(QueryReport.columnName('createdAt')).index();
      table.dateTime(QueryReport.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(QueryReport.table);
  }
}
