import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import FirebaseAnalyticsQueueLog from 'App/Models/FirebaseAnalyticsQueueLog';

export default class CreateFirebaseAnalyticsQueueLogs extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(FirebaseAnalyticsQueueLog.table, (table) => {
      table.bigInteger(FirebaseAnalyticsQueueLog.columnName('id')).primary();
      table.bigInteger(FirebaseAnalyticsQueueLog.columnName('customerId')).notNullable().defaultTo(0).index();
      table.string(FirebaseAnalyticsQueueLog.columnName('step')).index();
      table.jsonb(FirebaseAnalyticsQueueLog.columnName('params'));
      table.boolean(FirebaseAnalyticsQueueLog.columnName('sent')).notNullable().defaultTo(false).index();
      table.timestamp(FirebaseAnalyticsQueueLog.columnName('sentAt')).nullable();
      table.string(FirebaseAnalyticsQueueLog.columnName('remark')).nullable();
      table.boolean(FirebaseAnalyticsQueueLog.columnName('error')).notNullable().defaultTo(false).index();
      table.timestamp(FirebaseAnalyticsQueueLog.columnName('errorAt')).nullable();
      table.text(FirebaseAnalyticsQueueLog.columnName('errorDetails')).nullable();
      table.integer(FirebaseAnalyticsQueueLog.columnName('retryCount')).notNullable().defaultTo(0).index();
      table.timestamp(FirebaseAnalyticsQueueLog.columnName('createdAt')).index();
      table.timestamp(FirebaseAnalyticsQueueLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(FirebaseAnalyticsQueueLog.table);
  }
}
