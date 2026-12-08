import { KafkaTopic } from '#contracts/enums/kafka_topic'
import { BaseKafkaProducer } from '#producers/base_kafka_producer'
import logger from '@adonisjs/core/services/logger'

export type EarnAckPayloadType = {
  earnedRewardsQueueLogId: number
  success: boolean
  errorMessage?: string
}

class EarnAckProducer extends BaseKafkaProducer {
  // Fire-and-forget by design, same as DCB_EARN_ACK/USAGE_SYNC_BACK — this
  // reports an outcome that already happened (or failed) here; a publish
  // failure must never unwind that. novio-api's existing
  // rewards:earned-rewards-retry sweep is the fallback if this never
  // arrives at all (once the row is timed out to error=true).
  public async send(payload: EarnAckPayloadType): Promise<void> {
    try {
      await this.publish(KafkaTopic.REWARDS.EARN_ACK, payload)
    } catch (error) {
      logger.error({ err: error, payload }, 'Failed to publish earn ack event')
    }
  }
}

export default new EarnAckProducer()
