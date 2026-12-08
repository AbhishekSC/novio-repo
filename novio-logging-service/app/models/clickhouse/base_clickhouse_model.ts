import { DateTime } from 'luxon';
import { SnakeCaseStrategy } from '#start/naming_strategy';
import clickhouse from 'adonisjs-clickhouse/services/main';
import type { BaseModel } from '@adonisjs/lucid/orm';
import type { ApplicationLogRow, KafkaApplicationLogPayload, KafkaLogPayload, ServiceLogRow } from '#types/core';
import CommonHelper from '#helpers/common';
import { DATE_FORMAT_STANDARD } from '#contracts/constants/constants';

/**
 * Abstract Base Model for ClickHouse.
 * Emulates Lucid ORM naming strategy & model metadata.
 */
export abstract class BaseClickhouseModel {
  public static readonly namingStrategy = new SnakeCaseStrategy();

  public static get table(): string {
    return this.namingStrategy.tableName(this as unknown as typeof BaseModel);
  }

  public static columnName(propertyName: string): string {
    return this.namingStrategy.columnName(this as unknown as typeof BaseModel, propertyName);
  }

  public static toServiceLogClickhouseRow(log: KafkaLogPayload, ingestedAt?: string): ServiceLogRow {
    return {
      event_id: log.eventId ?? CommonHelper.uniqueString(16),
      novio_code: log.novioCode,
      log_type: log.logType,
      identifier: log.identifier,
      status: log.status,
      error_message: log.errorMessage ?? '',
      response_time: log.responseTime ?? 0,
      request: log.request ? JSON.stringify(log.request) : '{}',
      response: log.response ? JSON.stringify(log.response) : '{}',
      metadata: log.metadata ?? {},
      produced_at: log.producedAt,
      ingested_at: ingestedAt ?? DateTime.now().toUTC().toFormat(DATE_FORMAT_STANDARD),
    };
  }

  public static toApplicationLogClickhouseRow(log: KafkaApplicationLogPayload, ingestedAt?: string): ApplicationLogRow {
    return {
      event_id: log.eventId ?? CommonHelper.uniqueString(16),
      novio_code: log.novioCode ?? '',
      platform: log.platform,
      level: log.level,
      identifier: log.identifier,
      status: log.status,
      error_message: log.errorMessage ?? '',
      response_time: log.responseTime ?? 0,
      request: log.request ? JSON.stringify(log.request) : '{}',
      response: log.response ? JSON.stringify(log.response) : '{}',
      metadata: log.metadata ?? {},
      produced_at: log.producedAt,
      ingested_at: ingestedAt ?? DateTime.now().toUTC().toFormat(DATE_FORMAT_STANDARD),
    };
  }

  public static async insert<T extends ServiceLogRow | ApplicationLogRow>(
    this: { readonly table: string },
    rows: T[],
  ): Promise<void> {
    await clickhouse.insert({
      table: this.table,
      values: rows,
      format: 'JSONEachRow',
    });
  }

  public static async count(this: { readonly table: string }): Promise<number> {
    const rows = await clickhouse
      .query({
        query: `SELECT count() as total FROM ${this.table}`,
      })
      .toJSONEachRow<{ total: string }>();
    return Number(rows[0]?.total ?? 0);
  }
}
