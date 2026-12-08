import DlqProducer from '#producers/dlq_producer';
import { CoreGroupConsumer } from '#consumers/core_group_consumer';
import { LoggingConsumerHandler } from '#kafkaHandler/logging_consumer_handler';

class QueueService {
  private readonly consumers = new CoreGroupConsumer([new LoggingConsumerHandler()]);

  private readonly producers = [DlqProducer];

  async startQueue(): Promise<void> {
    await Promise.all([this.consumers.connect(), ...this.producers.map((p) => p.connect())]);
  }

  async stopQueue(): Promise<void> {
    await Promise.all([this.consumers.disconnect(), ...this.producers.map((p) => p.disconnect())]);
  }
}

export default new QueueService();
