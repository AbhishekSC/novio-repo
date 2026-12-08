import { BaseSchema } from 'adonisjs-clickhouse/schema';
import ApplicationLog from '#models/clickhouse/application_log';

export default class CreateApplicationLogs extends BaseSchema {
  async up(): Promise<void> {
    await this.client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${ApplicationLog.table}
        (
          ${ApplicationLog.columnName('eventId')}      String,
          ${ApplicationLog.columnName('novioCode')}   String,
          ${ApplicationLog.columnName('platform')}     LowCardinality(String),
          ${ApplicationLog.columnName('level')}        LowCardinality(String),
          ${ApplicationLog.columnName('identifier')}   LowCardinality(String),
          ${ApplicationLog.columnName('status')}       String,
          ${ApplicationLog.columnName('errorMessage')} String,
          ${ApplicationLog.columnName('responseTime')} UInt32,
          ${ApplicationLog.columnName('request')}      String,
          ${ApplicationLog.columnName('response')}     String,
          ${ApplicationLog.columnName('metadata')}     JSON,
          ${ApplicationLog.columnName('producedAt')}   DateTime64(3),
          ${ApplicationLog.columnName('ingestedAt')}   DateTime DEFAULT now()
        )
        ENGINE = ReplacingMergeTree(${ApplicationLog.columnName('ingestedAt')})
        PRIMARY KEY (${ApplicationLog.columnName('eventId')})
        ORDER BY (${ApplicationLog.columnName('eventId')}, ${ApplicationLog.columnName('producedAt')})
        SETTINGS index_granularity = 8192
      `,
    });
  }

  async down(): Promise<void> {
    await this.client.command({
      query: `DROP TABLE IF EXISTS ${ApplicationLog.table}`,
    });
  }
}
