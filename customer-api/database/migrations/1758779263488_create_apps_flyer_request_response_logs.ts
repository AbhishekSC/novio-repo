import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import AppsFlyerRequestResponseLog from 'App/Models/AppsFlyerRequestResponseLog';

export default class CreateAppsFlyerRequestResponseLog extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(AppsFlyerRequestResponseLog.table, (table) => {
      table.bigInteger(AppsFlyerRequestResponseLog.columnName('id')).primary();
      table.string(AppsFlyerRequestResponseLog.columnName('step')).index();
      table.jsonb(AppsFlyerRequestResponseLog.columnName('request'));
      table.text(AppsFlyerRequestResponseLog.columnName('requestRaw'));
      table.jsonb(AppsFlyerRequestResponseLog.columnName('response'));
      table.text(AppsFlyerRequestResponseLog.columnName('responseRaw'));
      table.jsonb(AppsFlyerRequestResponseLog.columnName('errorDetails'));
      table.integer(AppsFlyerRequestResponseLog.columnName('responseTime'));
      table.bigInteger(AppsFlyerRequestResponseLog.columnName('customerId')).index();
      table.string(AppsFlyerRequestResponseLog.columnName('lenderId')).index();
      table.dateTime(AppsFlyerRequestResponseLog.columnName('createdAt')).index();
      table.dateTime(AppsFlyerRequestResponseLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(AppsFlyerRequestResponseLog.table);
  }
}
