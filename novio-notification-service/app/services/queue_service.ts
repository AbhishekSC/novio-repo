import LoggingProducer from '#producers/novio_logging_producer';
import NotificationProducer from '#producers/notification_producer';

import { CoreGroupConsumer } from '#consumers/core_group_consumer';
import { NotificationConsumerHandler } from '#kafkaHandler/notification_consumer_handler';
import { NovioCustomerDetailConsumerHandler } from '#kafkaHandler/novio_customer_detail_consumer';

class QueueService {
  private readonly consumers = new CoreGroupConsumer([
    new NotificationConsumerHandler(),
    new NovioCustomerDetailConsumerHandler(),
  ]);

  private readonly producers = [LoggingProducer, NotificationProducer];

  async startQueue(): Promise<void> {
    await Promise.all([this.consumers.connect(), ...this.producers.map((p) => p.connect())]);
  }

  async stopQueue(): Promise<void> {
    await Promise.all([this.consumers.disconnect(), ...this.producers.map((p) => p.disconnect())]);
  }
}

export default new QueueService();
