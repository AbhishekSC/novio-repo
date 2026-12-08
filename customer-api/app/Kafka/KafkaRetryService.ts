import { DateTime } from 'luxon';
import KafkaConsumerRetry, { ConsumerRetryMetaType } from 'App/Models/KafkaConsumerRetry';
import Utils from 'App/Utils/Utils';

export const KAFKA_RETRY_MAX_ATTEMPTS = 10;

const BASE_RETRY_DELAY_MINUTES = 1;

const MAX_RETRY_DELAY_MINUTES = 60;

export type KafkaRetryFailurePayload = {
  novioCode?: string;
  topic: string;
  payload: Record<string, unknown> & { retryCount?: number; meta?: ConsumerRetryMetaType };
  error: unknown;
};

class KafkaRetryService {
  // Exponential backoff: 1, 2, 4, 8... minutes, capped at MAX_RETRY_DELAY_MINUTES
  public nextRetryAt(retryCount: number): DateTime {
    const delayMinutes = Math.min(BASE_RETRY_DELAY_MINUTES * 2 ** retryCount, MAX_RETRY_DELAY_MINUTES);
    return DateTime.local().plus({ minutes: delayMinutes });
  }

  public buildRetryMeta(
    errorDetail: string,
    payload?: ConsumerRetryMetaType,
    retryCount?: number,
  ): ConsumerRetryMetaType {
    const previousErrors = payload?.errors ?? [];

    return {
      errors: [
        ...previousErrors,
        {
          errorDetail,
          retryCount: retryCount ?? 0,
          errorAt: DateTime.now(),
        },
      ],
    };
  }

  public async recordFailure({ novioCode, topic, payload, error }: KafkaRetryFailurePayload): Promise<void> {
    const errorDetail = Utils.collectionToString(error as Record<string, unknown>);

    const { meta, retryCount } = payload;

    const nextRetryAt = this.nextRetryAt(payload.retryCount ?? 0);

    const metaData = this.buildRetryMeta(errorDetail, meta, retryCount);

    await KafkaConsumerRetry.validateCreate({
      novioCode,
      topic,
      payload,
      error: true,
      // Matches the object shape commands/KafkaConsumerRetry.ts's retry loop
      // already writes on a repeat failure — the create validator expects an
      // object here, but this was passing the bare string, so every very
      // first failure record for any Kafka consumer failed its own
      // validation instead of being saved.
      errorDetails: { message: errorDetail },
      retryCount: payload.retryCount ?? 0,
      nextRetryAt,
      meta: metaData,
    });
  }
}

export default new KafkaRetryService();
