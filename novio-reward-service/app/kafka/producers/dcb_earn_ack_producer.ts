import { KafkaTopic } from '#contracts/enums/kafka_topic';
import { BaseKafkaProducer } from '#producers/base_kafka_producer';
import logger from '@adonisjs/core/services/logger';

export type DcbEarnAckPayloadType = {
  rowId: number;
  dcbTransactionId: string;
  dcbEntityId: string;
  success: boolean;
  errorMessage?: string;
};

class DcbEarnAckProducer extends BaseKafkaProducer {
  // Fire-and-forget by design, same as USAGE_SYNC_BACK — this reports an
  // outcome that already happened (or failed) here; a publish failure must
  // never unwind that. novio-api's timeout sweep is the fallback if this
  // never arrives at all.
  public async send(payload: DcbEarnAckPayloadType): Promise<void> {
    try {
      await this.publish(KafkaTopic.REWARDS.DCB_EARN_ACK, payload);
    } catch (error) {
      logger.error({ err: error, payload }, 'Failed to publish DCB earn ack event');
    }
  }
}

export default new DcbEarnAckProducer();
