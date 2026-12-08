import { column } from '@adonisjs/lucid/orm';
import BaseEnhancedModel from './base_enhanced_model.js';
import { NotificationChannelEnum } from '#contracts/enums/kafka_topic';
import { NotificationStatusEnum } from '#contracts/enums/core';
import { NotificationTypeEnum } from '#libraries/clevertap/contracts/enum/index';
import { DateTime } from 'luxon';
import { type NotificationAttemptEntry } from '../../contracts/types/core.ts';

export type { NotificationAttemptEntry };

export type NotificationMetaType = {
  attemptedList: NotificationAttemptEntry[];
};

export default class NotificationLog extends BaseEnhancedModel {
  public static readonly table = 'tbl_notification_logs';

  @column()
  declare eventId: string;

  @column()
  declare idempotencyKey: string;

  @column()
  declare channel: NotificationChannelEnum;

  @column()
  declare status: NotificationStatusEnum;

  @column()
  declare type: NotificationTypeEnum | string;

  @column()
  declare novioCode: string;

  @column()
  declare timestamp: number;

  @column()
  declare version: number;

  @column()
  declare request: Record<string, unknown>;

  @column()
  declare response: Record<string, unknown>;

  @column()
  declare requestRaw: string;

  @column()
  declare responseRaw: string;

  @column()
  declare errorDetails: string;

  @column()
  declare responseTime: number;

  @column()
  declare retryCount: number;

  @column()
  declare nextRetryAt: DateTime;

  @column()
  declare meta: NotificationMetaType;
}
