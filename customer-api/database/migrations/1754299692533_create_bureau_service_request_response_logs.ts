import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import BureauServiceRequestResponseLog from 'App/Models/BureauServiceRequestResponseLog';

export default class CreateBureauServiceRequestResponseLog extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(BureauServiceRequestResponseLog.table, (table) => {
      table.bigInteger(BureauServiceRequestResponseLog.columnName('id')).primary();
      table.bigInteger(BureauServiceRequestResponseLog.columnName('customerId')).notNullable().index();
      table.string(BureauServiceRequestResponseLog.columnName('step'), 255).notNullable().index();
      table.jsonb(BureauServiceRequestResponseLog.columnName('request')).nullable();
      table.jsonb(BureauServiceRequestResponseLog.columnName('response')).nullable();
      table.string(BureauServiceRequestResponseLog.columnName('status'), 255).notNullable().index();
      table.jsonb(BureauServiceRequestResponseLog.columnName('errorDetails')).nullable();
      table.integer(BureauServiceRequestResponseLog.columnName('responseTime')).index();

      table.dateTime(BureauServiceRequestResponseLog.columnName('createdAt')).index();
      table.dateTime(BureauServiceRequestResponseLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(BureauServiceRequestResponseLog.table);
  }
}
