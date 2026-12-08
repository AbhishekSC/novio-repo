import { BaseSchema } from 'adonisjs-clickhouse/schema';
import UpiServiceLog from '#models/clickhouse/upi_service_log';

export default class CreateUpiServiceLogs extends BaseSchema {
  async up(): Promise<void> {
    await this.client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${UpiServiceLog.table}
        (
          ${UpiServiceLog.columnName('eventId')}      String,
          ${UpiServiceLog.columnName('novioCode')}      String,
          ${UpiServiceLog.columnName('logType')}      LowCardinality(String),
          ${UpiServiceLog.columnName('identifier')}    LowCardinality(String),
          ${UpiServiceLog.columnName('status')}        String,
          ${UpiServiceLog.columnName('errorMessage')} String,
          ${UpiServiceLog.columnName('responseTime')} UInt32,
          ${UpiServiceLog.columnName('request')}       String,
          ${UpiServiceLog.columnName('response')}      String,
          ${UpiServiceLog.columnName('metadata')}      JSON,
          ${UpiServiceLog.columnName('producedAt')}   DateTime64(3),
          ${UpiServiceLog.columnName('ingestedAt')}   DateTime DEFAULT now()
        )
        ENGINE = ReplacingMergeTree(${UpiServiceLog.columnName('ingestedAt')})
        PRIMARY KEY (${UpiServiceLog.columnName('eventId')})
        ORDER BY (${UpiServiceLog.columnName('eventId')})
        SETTINGS index_granularity = 8192
      `,
    });
  }

  async down(): Promise<void> {
    await this.client.command({
      query: `DROP TABLE IF EXISTS ${UpiServiceLog.table}`,
    });
  }
}
