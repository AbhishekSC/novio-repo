import { BaseKafkaProducer } from '../KafkaProducer';

class KafkaConsumerRetryProducer extends BaseKafkaProducer {
  protected get topics(): string[] {
    return [];
  }

  public async republish(topic: string, payload: Record<string, unknown>): Promise<void> {
    await this.publish(topic, payload);
  }
}

export default new KafkaConsumerRetryProducer();
