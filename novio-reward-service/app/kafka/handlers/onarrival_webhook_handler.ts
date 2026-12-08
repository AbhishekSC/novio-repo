import { KafkaTopic } from '#contracts/enums/kafka_topic';
import { type KafkaTopicHandler } from '#types/kafka_handler';
import OnArrivalWebhookService from '#services/onarrival_webhook_service';

// Consumer side of the durable-retry restoration — processWithRetry() blocks
// this handler for up to WEBHOOK_MAX_RETRIES * 60s on repeated failure,
// same as customer-api's original OnArrivalWebhookQueue. Always acks (returns
// true): the retry loop already exhausted itself internally before this
// returns, so there's nothing left for Kafka's own redelivery to do.
export class OnArrivalWebhookHandler implements KafkaTopicHandler {
  public readonly topic = KafkaTopic.REWARDS.ONARRIVAL_WEBHOOK;

  public async process(rawPayload: Record<string, unknown>): Promise<boolean> {
    const onArrivalWebhookLogId = rawPayload.onArrivalWebhookLogId as number | undefined;
    if (!onArrivalWebhookLogId) {
      return true;
    }

    await OnArrivalWebhookService.processWithRetry(onArrivalWebhookLogId);
    return true;
  }
}
