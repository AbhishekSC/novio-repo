import env from '#start/env';
import { Kafka, type LogEntry } from 'kafkajs';
import emitter from '@adonisjs/core/services/emitter';
import CommonHelper from '#helpers/common';
import { KafkaErrorCodeEnum } from '#contracts/enums/kafka_topic';
import logger from '@adonisjs/core/services/logger';

export const kafkaConfig = {
  clientId: env.get('KAFKA_CLIENT_ID'),
  brokers: env
    .get('KAFKA_BROKER_LIST')
    .split(',')
    .map((broker) => broker.trim())
    .filter(Boolean),
  connectionTimeout: 10_000,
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
    sessionTimeout: 1000 * 60 * 5,
    rebalanceTimeout: 1000 * 60,
  },
};

function getErrorCode(entry: LogEntry): string | undefined {
  for (const [key, message] of Object.entries(KafkaErrorCodeEnum)) {
    if (entry.log?.error === message) {
      return key;
    }
  }
  return undefined;
}

// The shared Kafka client, matching novio-upi-service's real pattern — one
// client per process, used by CoreGroupConsumer and any handler that needs it.
export const kafkaClient = new Kafka({
  clientId: kafkaConfig.clientId,
  brokers: kafkaConfig.brokers,
  ssl: CommonHelper.isProduction(),
  logCreator:
    () =>
    (entry: LogEntry): void => {
      try {
        entry.log.code = getErrorCode(entry);
        emitter.emit('log-object', { error: entry.log, context: 'kafka', message: 'kafka-log' });
      } catch (_error) {
        logger.error({ err: _error, log: entry.log }, 'Kafka log error');
      }
    },
});

// Kept as the default export too — app/kafka/producers/base_kafka_producer.ts and
// app/kafka/queues/base_kafka_queue.ts (the scaffold's own convention, untouched
// here) still import this as `import kafkaConfig from '#config/kafka'`.
export default kafkaConfig;
