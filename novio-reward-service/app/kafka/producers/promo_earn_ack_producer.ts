import { KafkaTopic } from '#contracts/enums/kafka_topic'
import { BaseKafkaProducer } from '#producers/base_kafka_producer'
import logger from '@adonisjs/core/services/logger'

export type PromoEarnAckPayloadType = {
  sourceReference: string
  customerId: number
  success: boolean
  errorMessage?: string
}

class PromoEarnAckProducer extends BaseKafkaProducer {
  // Fire-and-forget by design, same as EARN_ACK/DCB_EARN_ACK — this reports
  // an outcome that already happened (or failed) here; a publish failure
  // must never unwind that.
  public async send(payload: PromoEarnAckPayloadType): Promise<void> {
    try {
      await this.publish(KafkaTopic.REWARDS.PROMO_EARN_ACK, payload)
    } catch (error) {
      logger.error({ err: error, payload }, 'Failed to publish promo earn ack event')
    }
  }
}

export default new PromoEarnAckProducer()
