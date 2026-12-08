import { type LoggingIdentifierEnum, type LoggingLogTypeEnum } from '#contracts/enums/core';
import { KafkaTopic } from '#contracts/enums/kafka_topic';
import { MonitoringCode } from '#contracts/enums/monitoring_code';
import { BaseKafkaProducer } from '#producers/base_kafka_producer';
import MonitoringService from '#services/monitoring_service';

export interface NovioLoggingPayloadType {
  eventId?: string;
  createdAt?: string;
  logType?: LoggingLogTypeEnum;
  novioCode?: string;
  identifier?: LoggingIdentifierEnum;
  status?: string;
  errorMessage?: string | null;
  responseTime?: number;
  request?: Record<string, unknown>;
  response?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
}

class NovioLoggingProducer extends BaseKafkaProducer {
  protected get topics(): string[] {
    return [KafkaTopic.NOVIO_LOGGING_TOPIC];
  }

  private async storeError(error: unknown, options?: NovioLoggingPayloadType): Promise<void> {
    MonitoringService.logMetric({
      code: MonitoringCode.NOVIO_UPI_SERVICE,
      error: error,
      responseTime: 0,
      status: 'error',
      novioCode: options?.novioCode || '',
      payload: options,
      response: {},
    });
  }

  public async send(options: NovioLoggingPayloadType): Promise<void> {
    try {
      await this.publish(KafkaTopic.NOVIO_LOGGING_TOPIC, {
        ...options,
        service: 'novio-upi-service',
      } as unknown as Record<string, unknown>);
    } catch (error) {
      await this.storeError(error, options);
    }
  }

  public async retry(options: NovioLoggingPayloadType): Promise<void> {
    await this.send(options);
  }
}

export default new NovioLoggingProducer();
