import { KafkaTopic } from '#contracts/enums/kafka_topic';
import { type KafkaTopicHandler } from '#types/kafka_handler';
import OnArrivalOutboundWebhookService from '#services/onarrival_outbound_webhook_service';

export class OnArrivalOutboundWebhookHandler implements KafkaTopicHandler {
  public readonly topic = KafkaTopic.REWARDS.ONARRIVAL_OUTBOUND_WEBHOOK;

  public async process(rawPayload: Record<string, unknown>): Promise<boolean> {
    const onArrivalOutboundWebhookLogId = rawPayload.onArrivalOutboundWebhookLogId as number | undefined;
    if (!onArrivalOutboundWebhookLogId) {
      return true;
    }

    await OnArrivalOutboundWebhookService.attemptWithRetry(onArrivalOutboundWebhookLogId);
    return true;
  }
}
