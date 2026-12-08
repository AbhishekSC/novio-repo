import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import FirebaseAnalyticsRequestResponseLog from 'App/Models/FirebaseAnalyticsRequestResponseLog';

export default class CreateFirebaseAnalyticsRequestResponseLogs extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(FirebaseAnalyticsRequestResponseLog.table, (table) => {
      table.bigInteger(FirebaseAnalyticsRequestResponseLog.columnName('id')).primary();
      table.string(FirebaseAnalyticsRequestResponseLog.columnName('step')).index();
      table.jsonb(FirebaseAnalyticsRequestResponseLog.columnName('request'));
      table.text(FirebaseAnalyticsRequestResponseLog.columnName('requestRaw'));
      table.jsonb(FirebaseAnalyticsRequestResponseLog.columnName('response'));
      table.text(FirebaseAnalyticsRequestResponseLog.columnName('responseRaw'));
      table.jsonb(FirebaseAnalyticsRequestResponseLog.columnName('errorDetails')).nullable();
      table.integer(FirebaseAnalyticsRequestResponseLog.columnName('responseTime'));
      table.bigInteger(FirebaseAnalyticsRequestResponseLog.columnName('customerId')).notNullable().defaultTo(0).index();

      table.timestamp(FirebaseAnalyticsRequestResponseLog.columnName('createdAt')).index();
      table.timestamp(FirebaseAnalyticsRequestResponseLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(FirebaseAnalyticsRequestResponseLog.table);
  }
}
