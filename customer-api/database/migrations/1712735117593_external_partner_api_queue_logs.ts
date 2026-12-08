import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import ExternalPartnerApiQueueLog from 'App/Models/ExternalPartnerApiQueueLog';

export default class ExternalPartnerApiQueueLogs extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(ExternalPartnerApiQueueLog.table, (table) => {
      table.bigInteger(ExternalPartnerApiQueueLog.columnName('id')).primary();
      table.string(ExternalPartnerApiQueueLog.columnName('step')).index();
      table.string(ExternalPartnerApiQueueLog.columnName('partnerName')).index();
      table.bigInteger(ExternalPartnerApiQueueLog.columnName('requestResponseLogId')).index();
      table.jsonb(ExternalPartnerApiQueueLog.columnName('request'));
      table.jsonb(ExternalPartnerApiQueueLog.columnName('response'));
      table.boolean(ExternalPartnerApiQueueLog.columnName('processed'));
      table.timestamp(ExternalPartnerApiQueueLog.columnName('processedAt'));
      table.boolean(ExternalPartnerApiQueueLog.columnName('error')).defaultTo(false);
      table.timestamp(ExternalPartnerApiQueueLog.columnName('errorAt'));
      table.text(ExternalPartnerApiQueueLog.columnName('errorDetails'));
      table.integer(ExternalPartnerApiQueueLog.columnName('retryCount'));
      table.timestamp(ExternalPartnerApiQueueLog.columnName('createdAt'));
      table.timestamp(ExternalPartnerApiQueueLog.columnName('updatedAt'));
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(ExternalPartnerApiQueueLog.table);
  }
}
