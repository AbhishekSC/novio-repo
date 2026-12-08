import { BaseKafkaConsumer } from './base_kafka_consumer.js';
import { KafkaGroupId, KafkaTopic } from '#contracts/enums/kafka_topic';
import RewardBlockListSyncHandler from '../handlers/reward_block_list_sync_handler.js';

export class RewardBlockListConsumer extends BaseKafkaConsumer {
  private readonly handler = RewardBlockListSyncHandler;

  constructor() {
    super(KafkaGroupId.REWARD_BLOCK_LIST_SYNC_GROUP);
  }

  protected get topics(): string[] {
    return [KafkaTopic.REWARDS.REWARD_BLOCK_LIST_SYNC];
  }

  protected get fromBeginning(): boolean {
    return true;
  }

  protected async process(topic: string, payload: Record<string, unknown>): Promise<boolean> {
    if (topic !== KafkaTopic.REWARDS.REWARD_BLOCK_LIST_SYNC) return true;
    return await this.handler.process(payload);
  }
}
