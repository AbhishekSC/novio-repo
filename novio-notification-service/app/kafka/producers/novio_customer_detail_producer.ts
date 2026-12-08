import { KafkaTopic } from '#contracts/enums/kafka_topic';
import { BaseKafkaProducer } from '#producers/base_kafka_producer';
import { type NovioCustomerDetailPayloadType } from '#kafkaHandler/novio_customer_detail_consumer';

class NovioCustomerDetailProducer extends BaseKafkaProducer {
  protected get topics(): string[] {
    return [KafkaTopic.NOVIO_CUSTOMER_DETAILS];
  }

  public async send(message: NovioCustomerDetailPayloadType): Promise<void> {
    await this.publish(KafkaTopic.NOVIO_CUSTOMER_DETAILS, message as unknown as Record<string, unknown>);
  }
}

export default new NovioCustomerDetailProducer();
