import { KafkaTopic } from 'App/Kafka/contract/enum';
import { BaseKafkaProducer } from '../KafkaProducer';

export type RewardServiceInvoiceDocumentSyncPayloadType = {
  customerRewardId: number;
  documentId: number;
};

// Published only via KafkaOutboxService.tryPublish — a publish failure is
// caught by the outbox retry sweep instead of being silently lost. Low
// stakes either way (pure cache update), but no reason not to use the same
// durable pattern already built for everything else going to reward-service.
class RewardServiceInvoiceDocumentSyncProducer extends BaseKafkaProducer {
  protected get topics(): string[] {
    return [KafkaTopic.REWARDS.INVOICE_DOCUMENT_SYNC];
  }

  public async publishOrThrow(payload: RewardServiceInvoiceDocumentSyncPayloadType): Promise<void> {
    await this.publish(KafkaTopic.REWARDS.INVOICE_DOCUMENT_SYNC, payload);
  }
}

export default new RewardServiceInvoiceDocumentSyncProducer();
