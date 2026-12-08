import { BaseClickhouseModel } from './base_clickhouse_model.ts';
import type { ApplicationLogRow } from '#types/core';

export type ApplicationLogRowType = ApplicationLogRow;

export default class ApplicationLog extends BaseClickhouseModel {
  public static readonly table = 'tbl_application_logs';

  declare eventId: string;

  declare novioCode: string;

  declare platform: string;

  declare level: string;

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
