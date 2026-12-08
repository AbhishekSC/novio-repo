import CommonHelper from '#helpers/common';
import { KafkaErrorCodeEnum } from '#contracts/enums/error_codes';
import env from '#start/env';
import emitter from '@adonisjs/core/services/emitter';
import { Kafka, logLevel, type LogEntry } from 'kafkajs';
import { Logger } from '@adonisjs/core/logger';
import { type Level } from '@adonisjs/core/types/logger';

export const kafkaConfig = {
  clientId: env.get('KAFKA_CLIENT_ID'),
  brokers: env
    .get('KAFKA_BROKER_LIST')
    .split(',')
    .map((broker) => broker.trim())
    .filter(Boolean),

  connectionTimeout: 300000,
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

function getErrorCode(entry: LogEntry): string | null {
  for (const [key, msg] of Object.entries(KafkaErrorCodeEnum)) {
    if (entry.log?.error === msg) {
      return key;
    }
  }
  return null;
}

export function toLogLevel(kafkaLogLevel: logLevel): Level {
  switch (kafkaLogLevel) {
    case logLevel.ERROR:
    case logLevel.NOTHING:
      return 'error';
    case logLevel.WARN:
      return 'warn';
    case logLevel.INFO:
      return 'info';
    case logLevel.DEBUG:
      return 'debug';
    default:
      return 'info';
  }
}

export const kafkaClient = new Kafka({
  clientId: kafkaConfig.clientId,
  brokers: kafkaConfig.brokers,
  ssl: CommonHelper.isProduction(),
  logLevel: logLevel.DEBUG,
  logCreator:
    () =>
    (entry): void => {
      try {
        entry.log.code = getErrorCode(entry);
        emitter.emit('log-object', {
          error: entry.log,
          context: 'kafka',
          message: 'kafka-log',
          level: toLogLevel(entry.level),
        });
      } catch {
        new Logger({ code: 'KAFKA_LOG_ERROR', level: 'error' }).error('Error while logging kafka log', { entry });
      }
    },
});
