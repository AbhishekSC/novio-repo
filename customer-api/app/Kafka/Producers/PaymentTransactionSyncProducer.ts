import { KafkaTopic } from 'App/Kafka/contract/enum';
import { BaseKafkaProducer } from '../KafkaProducer';
import Event from '@ioc:Adonis/Core/Event';

export type PaymentTransactionSyncPayloadType = {
  transactionId: number;
  customerId: number;
  orderId: string;
  brandName: string | null;
  denomination: number | null;
  amount: number;
  productType: string;
  transactionStatus: string;
  modeOfPayment: string | null;
  paymentGateway: string | null;
  isRefunded: boolean;
  meta: Record<string, any> | null;
  transactionDate: string;
};

class PaymentTransactionSyncProducer extends BaseKafkaProducer {
  protected get topics(): string[] {
    return [KafkaTopic.REWARDS.PAYMENT_TRANSACTION_SYNC];
  }

  /**
   * Sends the payload with an internal exponential backoff retry loop.
   *
   * NOTE: Call this method WITHOUT `await` in model hooks to ensure
   * webhook HTTP responses are not blocked by Kafka downtime.
   *
   * Durability model:
   * - Each failed attempt is logged immediately (not just after all 5),
   *   so even if the process dies mid-backoff the failure is on record.
   * - On permanent failure (all retries exhausted), throws an error so
   *   the caller's .catch() can take durable action (e.g. mark a DB flag).
   * - The reconciliation cron (cache:reconcile-payment-transactions)
   *   sweeps all recent PaymentTransaction rows regardless, so any
   *   missed sync is healed within its configured window (default 24h).
   */
  public async sendWithRetry(payload: PaymentTransactionSyncPayloadType): Promise<void> {
    const maxRetries = 3;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        await this.publish(KafkaTopic.REWARDS.PAYMENT_TRANSACTION_SYNC, payload);
        return; // Success
      } catch (error) {
        // Log every failed attempt immediately — if the process crashes
        // between retries, at least this attempt is on record.
        Event.emit('log-object', {
          error,
          context: 'kafka',
          message: `Payment cache sync attempt ${attempt}/${maxRetries} failed for txn ${payload.transactionId}`,
        });

        if (attempt >= maxRetries) {
          // Throw so the caller's .catch() can take durable action.
          // The reconciliation cron will heal this within 24h regardless.
          throw new Error(
            `Permanently failed to publish payment cache sync for txn ${payload.transactionId} after ${maxRetries} retries.`,
          );
        }

        // Exponential backoff: 500ms, 1s — kept short to minimize
        // in-memory exposure window (total ≈1.5s, not 31s).
        const backoffMs = Math.pow(2, attempt - 1) * 500;
        await new Promise((resolve) => setTimeout(resolve, backoffMs));
      }
    }
  }
}

export default new PaymentTransactionSyncProducer();
