import { BaseModel, column } from '@adonisjs/lucid/orm';
import { DateTime } from 'luxon';

// Every Kafka message whose handler failed (threw, or genuinely couldn't
// complete) lands here before the consumer commits its offset — see
// base_kafka_consumer.ts's handleMessage for why this exists: committing
// without recording the failure meant the message was silently skipped
// forever the moment a later message on the same partition committed past
// it.
export default class KafkaDeadLetter extends BaseModel {
  public static readonly table = 'tbl_kafka_dead_letters';

  @column({ isPrimary: true })
  declare id: number;

  @column()
  declare topic: string;

  @column()
  declare partition: number;

  @column()
  declare offset: string;

  @column()
  declare payload: Record<string, unknown>;

  @column()
  declare errorDetails: string | null;

  @column()
  declare resolved: boolean;

  @column.dateTime()
  declare resolvedAt: DateTime | null;

  @column()
  declare retryCount: number;

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime;

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  declare updatedAt: DateTime;
}
