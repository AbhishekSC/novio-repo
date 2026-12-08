import { KafkaTopic } from '#contracts/enums/kafka_topic';
import { BaseKafkaProducer } from '#producers/base_kafka_producer';
import { type NotificationMessage } from '#types/notification';
import MonitoringService from '#services/monitoring_service';
import { MonitoringCode } from '#contracts/enums/monitoring_code';

class NovioNotificationProducer extends BaseKafkaProducer {
  protected get topics(): string[] {
    return [KafkaTopic.NOTIFICATION.NOVIO_ALL_NOTIFICATION_TOPIC];
  }

  private async storeError(error: unknown, options?: NotificationMessage): Promise<void> {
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

  public async send(options: NotificationMessage): Promise<void> {
    try {
      await this.publish(KafkaTopic.NOTIFICATION.NOVIO_ALL_NOTIFICATION_TOPIC, options);
    } catch (error) {
      await this.storeError(error, options);
    }
  }

  public async retry(options: NotificationMessage): Promise<void> {
    await this.send(options);
  }
}

export default new NovioNotificationProducer();
