import { BaseClickhouseModel } from './base_clickhouse_model.ts';
import type { ServiceLogRow } from '#types/core';

export type NotificationServiceLogRow = ServiceLogRow;

export default class NotificationServiceLog extends BaseClickhouseModel {
  public static readonly table = 'tbl_notification_service_logs';

  declare eventId: string;

  declare logType: string;

  declare novioCode: string;

  declare identifier: string;

  declare status: string;

  declare errorMessage: string;

  declare responseTime: number;

  declare request: string;

  declare response: string;

  declare metadata: Record<string, unknown>;

  declare producedAt: string;

  declare ingestedAt: string;
}
