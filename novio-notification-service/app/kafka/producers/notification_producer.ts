import { KafkaTopic } from '#contracts/enums/kafka_topic';
import { BaseKafkaProducer } from '#producers/base_kafka_producer';
import { type NotificationMessage } from '#types/core';

class NotificationProducer extends BaseKafkaProducer {
  protected get topics(): string[] {
    return [KafkaTopic.NOTIFICATION.NOVIO_ALL_NOTIFICATION_TOPIC];
  }

  public async send(message: NotificationMessage): Promise<void> {
    await this.publish(
      KafkaTopic.NOTIFICATION.NOVIO_ALL_NOTIFICATION_TOPIC,
      message as unknown as Record<string, unknown>,
    );
  }
}

export default new NotificationProducer();
