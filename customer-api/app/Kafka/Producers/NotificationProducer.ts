import { BaseKafkaProducer } from 'App/Kafka/KafkaProducer';
import { KafkaTopic } from '../contract/enum';
import { NotificationMessage } from '../contract/type';
import Event from '@ioc:Adonis/Core/Event';

class NotificationProducer extends BaseKafkaProducer {
  protected get topics(): string[] {
    return [KafkaTopic.NOTIFICATION.NOVIO_ALL_NOTIFICATION_TOPIC];
  }

  private async storeError(error: unknown): Promise<void> {
    Event.emit('log-object', { error, context: 'kafka', message: 'Error sending to queue' });
  }

  public async send(options: NotificationMessage): Promise<void> {
    try {
      await this.publish(KafkaTopic.NOTIFICATION.NOVIO_ALL_NOTIFICATION_TOPIC, options);
    } catch (error) {
      await this.storeError(error);
    }
  }

  public async retry(options: NotificationMessage): Promise<void> {
    await this.send(options);
  }
}

export default new NotificationProducer();
