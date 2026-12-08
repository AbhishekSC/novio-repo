import { column } from '@ioc:Adonis/Lucid/Orm';
import { DateTime } from 'luxon';
import BaseNumberIdModel from './BaseNumberIdModel';

// Transactional outbox: a row here is written in the SAME DB transaction as
// the business-state change it announces (e.g. PaymentTransaction -> SUCCESS
// in AirpayService/PayuService), so the event can never be silently lost the
// way a bare producer.send() call can be if Kafka is briefly unreachable
// right after that status commits. KafkaOutboxPublishService attempts the
// actual Kafka send right after commit (best-effort) and the
// kafka:outbox-retry command sweeps anything still unpublished.
export default class KafkaOutboxEvent extends BaseNumberIdModel {
  public static table = 'tbl_kafka_outbox_events';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public paymentTransactionId: number;

  @column()
  public topic: string;

  @column()
  public payload: Record<string, unknown>;

  @column()
  public published: boolean;

  @column()
  public publishedAt: DateTime;

  @column()
  public error: boolean;

  @column()
  public errorAt: DateTime;

  @column()
  public errorDetails: Record<string, unknown>;

  @column()
  public retryCount: number;
}
