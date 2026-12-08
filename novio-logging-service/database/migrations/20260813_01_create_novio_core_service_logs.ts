import { BaseSchema } from 'adonisjs-clickhouse/schema';
import NovioCoreServiceLog from '#models/clickhouse/novio_core_service_log';

export default class CreateNovioCoreServiceLogs extends BaseSchema {
  async up(): Promise<void> {
    await this.client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${NovioCoreServiceLog.table}
        (
          ${NovioCoreServiceLog.columnName('eventId')}      String,
          ${NovioCoreServiceLog.columnName('novioCode')}    String,
          ${NovioCoreServiceLog.columnName('logType')}      LowCardinality(String),
          ${NovioCoreServiceLog.columnName('identifier')}   LowCardinality(String),
          ${NovioCoreServiceLog.columnName('status')}       String,
          ${NovioCoreServiceLog.columnName('errorMessage')} String,
          ${NovioCoreServiceLog.columnName('responseTime')} UInt32,
          ${NovioCoreServiceLog.columnName('request')}      String,
          ${NovioCoreServiceLog.columnName('response')}     String,
          ${NovioCoreServiceLog.columnName('metadata')}     JSON,
          ${NovioCoreServiceLog.columnName('producedAt')}   DateTime64(3),
          ${NovioCoreServiceLog.columnName('ingestedAt')}   DateTime DEFAULT now()
        )
        ENGINE = ReplacingMergeTree(${NovioCoreServiceLog.columnName('ingestedAt')})
        PRIMARY KEY (${NovioCoreServiceLog.columnName('eventId')})
        ORDER BY (${NovioCoreServiceLog.columnName('eventId')})
        SETTINGS index_granularity = 8192
      `,
    });
  }

  async down(): Promise<void> {
    await this.client.command({
      query: `DROP TABLE IF EXISTS ${NovioCoreServiceLog.table}`,
    });
  }
}
