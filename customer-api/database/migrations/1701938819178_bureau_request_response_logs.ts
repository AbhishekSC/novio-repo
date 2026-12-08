import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import BureauRequestResponseLog from 'App/Models/BureauRequestResponseLog';

export default class CreateBureauRequestResponseLog extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(BureauRequestResponseLog.table, (table) => {
      table.bigInteger(BureauRequestResponseLog.columnName('id')).primary();
      table.string(BureauRequestResponseLog.columnName('step'));
      table.bigInteger(BureauRequestResponseLog.columnName('customerRegistrationId')).index();
      table.jsonb(BureauRequestResponseLog.columnName('request'));
      table.text(BureauRequestResponseLog.columnName('requestRaw'));
      table.jsonb(BureauRequestResponseLog.columnName('response'));
      table.text(BureauRequestResponseLog.columnName('responseRaw'));
      table.jsonb(BureauRequestResponseLog.columnName('errorDetails'));
      table.boolean(BureauRequestResponseLog.columnName('archived')).defaultTo(false).notNullable();

      table.dateTime(BureauRequestResponseLog.columnName('createdAt')).index();
      table.dateTime(BureauRequestResponseLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(BureauRequestResponseLog.table);
  }
}
