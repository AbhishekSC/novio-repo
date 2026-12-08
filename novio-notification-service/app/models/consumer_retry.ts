import { column } from '@adonisjs/lucid/orm';
import BaseEnhancedModel from './base_enhanced_model.ts';
import { DateTime } from 'luxon';

export type ConsumerRetryMetaType = {
  errors: {
    errorDetail: string;
    retryCount: number;
    errorAt: DateTime;
  }[];
};

export function toMetaDateTime(value: DateTime | string | null | undefined): DateTime {
  return DateTime.isDateTime(value) ? value : DateTime.fromISO(String(value));
}

export default class ConsumerRetry extends BaseEnhancedModel {
  public static readonly table = 'tbl_consumer_retry';

  @column()
  declare novioCode: string;

  @column()
  declare payload: Record<string, unknown>;

  @column()
  declare topic: string;

  @column()
  declare errorDetail: string;

  @column()
  declare error: boolean;

  @column()
  declare retryCount: number;

  @column.dateTime()
  declare nextRetryAt: DateTime;

  @column()
  declare meta: ConsumerRetryMetaType;
}
