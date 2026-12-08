import { BaseKafkaProducer } from '../KafkaProducer';
import { KafkaTopic, LoggingIdentifierEnum, LoggingLogTypeEnum } from '../contract/enum';
import Event from '@ioc:Adonis/Core/Event';

export interface NovioLoggingPayloadType {
  eventId?: string;
  producedAt?: string;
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

class LoggingProducer extends BaseKafkaProducer {
  protected get topics(): string[] {
    return [KafkaTopic.NOVIO_LOGGING_TOPIC];
  }

  public async send(options: NovioLoggingPayloadType): Promise<void> {
    try {
      await this.publish(KafkaTopic.NOVIO_LOGGING_TOPIC, {
        ...options,
        service: 'novio-core-service',
      });
    } catch (error) {
      Event.emit('log-object', { error, context: 'kafka', message: 'Error sending to queue' });
    }
  }

  public async retry(options: NovioLoggingPayloadType): Promise<void> {
    await this.send(options);
  }
}

export default new LoggingProducer();
