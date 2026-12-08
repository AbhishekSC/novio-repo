import { KafkaTopicEnum } from '#contracts/constants/kafka';
import { ServiceEnum } from '#contracts/enums/service';
import { MonitoringCode } from '#contracts/enums/logger';
import {
  type KafkaApplicationLogPayload,
  type KafkaLogPayload,
  type KafkaTopicHandler,
  type NovioLoggingPayload,
} from '#types/core';
import upiService from '#services/upi_logging_service';
import notificationService from '#services/notification_logging_service';
import applicationLoggingService from '#services/application_logging_service';
import novioCoreLoggingService from '#services/novio_core_logging_service';
import MonitoringService from '#services/monitoring_service';

export class LoggingConsumerHandler implements KafkaTopicHandler {
  public readonly topic = KafkaTopicEnum.NovioLogging;

  public async process(payload: NovioLoggingPayload): Promise<boolean> {
    switch (payload.service) {
      case ServiceEnum.UpiService:
        await upiService.insertLog(payload as KafkaLogPayload, this.topic);
        break;

      case ServiceEnum.NotificationService:
        await notificationService.insertLog(payload as KafkaLogPayload, this.topic);
        break;

      case ServiceEnum.CoreService:
        await novioCoreLoggingService.insertLog(payload as KafkaLogPayload, this.topic);
        break;

      case ServiceEnum.ApplicationService:
        await applicationLoggingService.insertLog(payload as KafkaApplicationLogPayload, this.topic);
        break;

      default:
        await this.handleUnsupportedService(payload);
        break;
    }

    return true;
  }

  private async handleUnsupportedService(payload: NovioLoggingPayload): Promise<void> {
    await MonitoringService.logMetric({
      code: MonitoringCode.UNSUPPORTED_SERVICE,
      status: 'warn',
      service: payload.service,
      eventId: payload.eventId,
      topic: this.topic,
      error: `Unsupported service type: ${payload.service}`,
      payload: payload as unknown as Record<string, unknown>,
    });
  }
}
