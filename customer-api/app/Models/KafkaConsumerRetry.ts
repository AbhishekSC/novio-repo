import { column } from '@ioc:Adonis/Lucid/Orm';
import { DateTime } from 'luxon';
import BaseNumberIdModel from './BaseNumberIdModel';

export type ConsumerRetryMetaType = {
  errors: {
    errorDetail: string;
    retryCount: number;
    errorAt: DateTime;
  }[];
};

export default class KafkaConsumerRetry extends BaseNumberIdModel {
  public static table = 'tbl_kafka_consumer_retries';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public novioCode: string;

  @column()
  public topic: string;

  @column()
  public payload: Record<string, unknown>;

  @column()
  public error: boolean;

  @column()
  public errorDetails: Record<string, unknown> | string;

  @column()
  public retryCount: number;

  @column.dateTime()
  public nextRetryAt: DateTime;

  @column()
  public meta: ConsumerRetryMetaType;
}
