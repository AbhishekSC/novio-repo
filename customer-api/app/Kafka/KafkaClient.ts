import { KafkaErrorCodeEnum } from 'Contracts/enums/ErrorCode';
import { Kafka, LogEntry } from 'kafkajs';
import Utils from 'App/Utils/Utils';
import Event from '@ioc:Adonis/Core/Event';
import Env from '@ioc:Adonis/Core/Env';

function getErrorCode(entry: LogEntry): string | null {
  for (const [key, msg] of Object.entries(KafkaErrorCodeEnum)) {
    if (entry.log?.error === msg) {
      return key;
    }
  }
  return null;
}

export const KafkaClient = new Kafka({
  clientId: Env.get('KAFKA_CLIENT_ID'),
  brokers: Env.get('KAFKA_BROKER_LIST').split(','),
  ssl: Utils.isProduction(),
  logCreator:
    () =>
    (entry): void => {
      try {
        entry.log.code = getErrorCode(entry);
        Event.emit('log-object', { error: entry.log, context: 'kafka', message: 'kafka-log' });
      } catch {
        console.error('Kafka log error:', entry.log);
      }
    },
});
