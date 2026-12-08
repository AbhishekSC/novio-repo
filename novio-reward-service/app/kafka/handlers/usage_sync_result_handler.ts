import { KafkaTopic } from '#contracts/enums/kafka_topic'
import { type KafkaTopicHandler } from '#types/kafka_handler'
import CustomerReward from '#models/customer_reward'
import { RewardsSourceEnum } from '#contracts/enums/rewards'

export type UsageSyncResultPayloadType = {
  event: string
  source: RewardsSourceEnum
  rewardTransactionId: number
  synced: boolean
}

// The reply half of USAGE_SYNC_BACK — novio-api reporting back whether it
// actually succeeded in telling the bank a customer's coins were spent, so
// CustomerReward.isSbmCoinUsageSynced/isDcbCoinUsageSynced can reflect
// reality instead of never being set at all. Shares the USAGE_SYNC_BACK
// topic (this service's own outgoing usage_sync messages land here too) —
// only event === 'sync_result' is acted on.
export class UsageSyncResultHandler implements KafkaTopicHandler {
  public readonly topic = KafkaTopic.REWARDS.USAGE_SYNC_BACK

  public async process(rawPayload: Record<string, unknown>): Promise<boolean> {
    const payload = rawPayload as UsageSyncResultPayloadType

    if (payload.event !== 'sync_result') {
      return true
    }

    const column =
      payload.source === RewardsSourceEnum.DCB ? 'isDcbCoinUsageSynced' : 'isSbmCoinUsageSynced'

    await CustomerReward.query()
      .where('rewardTransactionId', payload.rewardTransactionId)
      .update({ [column]: payload.synced })

    return true
  }
}
