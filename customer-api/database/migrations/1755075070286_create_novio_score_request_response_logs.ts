import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import NovioScoreRequestResponseLog from 'App/Models/NovioScoreRequestResponseLog';

export default class CreateNovioScoreRequestResponseLog extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(NovioScoreRequestResponseLog.table, (table) => {
      table.bigInteger(NovioScoreRequestResponseLog.columnName('id')).primary();
      table.bigInteger(NovioScoreRequestResponseLog.columnName('customerId')).nullable().index();
      table.bigInteger(NovioScoreRequestResponseLog.columnName('adminId')).nullable().index();
      table.string(NovioScoreRequestResponseLog.columnName('step'), 30).notNullable().index();
      table.jsonb(NovioScoreRequestResponseLog.columnName('request')).nullable();
      table.jsonb(NovioScoreRequestResponseLog.columnName('response')).nullable();
      table.string(NovioScoreRequestResponseLog.columnName('status'), 30).notNullable().index();
      table.jsonb(NovioScoreRequestResponseLog.columnName('errorDetails')).nullable();
      table.integer(NovioScoreRequestResponseLog.columnName('responseTime'));
      table.dateTime(NovioScoreRequestResponseLog.columnName('createdAt')).index();
      table.dateTime(NovioScoreRequestResponseLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(NovioScoreRequestResponseLog.table);
  }
}
