import { KafkaErrorCodeEnum } from '#contracts/enums/kafka_topic';
import CommonHelper from '#helpers/common';
import env from '#start/env';
import emitter from '@adonisjs/core/services/emitter';
import { Kafka, type LogEntry } from 'kafkajs';

export const kafkaConfig = {
  clientId: env.get('KAFKA_CLIENT_ID'),
  brokers: env
    .get('KAFKA_BROKER_LIST')
    .split(',')
    .map((broker) => broker.trim())
    .filter(Boolean),

  connectionTimeout: 30000,
  requestTimeout: 30_000,
  retry: {
    initialRetryTime: 300,
    retries: 8,
    factor: 0.2,
    multiplier: 2,
    maxRetryTime: 30_000,
  },
  consumer: {
    fromBeginning: false,
    sessionTimeout: 300000,
    rebalanceTimeout: 1000 * 60,
  },
};

function getErrorCode(entry: LogEntry): string | null {
  for (const [key, msg] of Object.entries(KafkaErrorCodeEnum)) {
    if (entry.log?.error === msg) {
      return key;
    }
  }
  return null;
}

export const kafkaClient = new Kafka({
  clientId: kafkaConfig.clientId,
  brokers: kafkaConfig.brokers,
  ssl: CommonHelper.isProduction(),
  logCreator:
    () =>
    (entry): void => {
      try {
        entry.log.code = getErrorCode(entry);
        emitter.emit('log-object', { error: entry.log, context: 'kafka', message: 'kafka-log' });
      } catch {
        console.error('Kafka log error:', entry.log);
      }
    },
});
