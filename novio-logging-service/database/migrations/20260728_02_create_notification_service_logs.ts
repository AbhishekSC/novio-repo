import { BaseSchema } from 'adonisjs-clickhouse/schema';
import NotificationServiceLog from '#models/clickhouse/notification_service_log';

export default class CreateNotificationServiceLogs extends BaseSchema {
  async up(): Promise<void> {
    await this.client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${NotificationServiceLog.table}
        (
          ${NotificationServiceLog.columnName('eventId')}      String,
          ${NotificationServiceLog.columnName('novioCode')}      String,
          ${NotificationServiceLog.columnName('logType')}      LowCardinality(String),
          ${NotificationServiceLog.columnName('identifier')}    LowCardinality(String),
          ${NotificationServiceLog.columnName('status')}        String,
          ${NotificationServiceLog.columnName('errorMessage')} String,
          ${NotificationServiceLog.columnName('responseTime')} UInt32,
          ${NotificationServiceLog.columnName('request')}       String,
          ${NotificationServiceLog.columnName('response')}      String,
          ${NotificationServiceLog.columnName('metadata')}      JSON,
          ${NotificationServiceLog.columnName('producedAt')}   DateTime64(3),
          ${NotificationServiceLog.columnName('ingestedAt')}   DateTime DEFAULT now()
        )
        ENGINE = ReplacingMergeTree(${NotificationServiceLog.columnName('ingestedAt')})
        PRIMARY KEY (${NotificationServiceLog.columnName('eventId')})
        ORDER BY (${NotificationServiceLog.columnName('eventId')})
        SETTINGS index_granularity = 8192
      `,
    });
  }

  async down(): Promise<void> {
    await this.client.command({
      query: `DROP TABLE IF EXISTS ${NotificationServiceLog.table}`,
    });
  }
}
