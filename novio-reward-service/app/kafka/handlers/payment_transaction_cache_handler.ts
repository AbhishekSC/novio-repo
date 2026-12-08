import { DateTime } from 'luxon';

import { KafkaTopic } from '#contracts/enums/kafka_topic';
import type { KafkaTopicHandler } from '#types/kafka_handler';
import PaymentTransactionCache from '#models/payment_transaction_cache';
import logger from '@adonisjs/core/services/logger';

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
  meta: Record<string, unknown> | null;
  transactionDate: string;
};

export class PaymentTransactionCacheHandler implements KafkaTopicHandler {
  public readonly topic = KafkaTopic.REWARDS.PAYMENT_TRANSACTION_SYNC;

  public async process(rawPayload: Record<string, unknown>): Promise<boolean> {
    const payload = rawPayload as PaymentTransactionSyncPayloadType;

    let attempts = 0;
    const maxRetries = 5;

    while (attempts < maxRetries) {
      try {
        const upsertData = {
          customerId: payload.customerId,
          orderId: payload.orderId,
          brandName: payload.brandName,
          denomination: payload.denomination,
          amount: payload.amount,
          productType: payload.productType,
          transactionStatus: payload.transactionStatus,
          modeOfPayment: payload.modeOfPayment,
          paymentGateway: payload.paymentGateway,
          isRefunded: payload.isRefunded,
          meta: payload.meta,
          transactionDate: DateTime.fromISO(payload.transactionDate),
        };

        const existing = await PaymentTransactionCache.query().where('transactionId', payload.transactionId).first();

        if (existing) {
          const incomingDate = DateTime.fromISO(payload.transactionDate);
          if (existing.transactionDate && incomingDate < existing.transactionDate) {
            return true;
          }
          existing.merge(upsertData);
          await existing.save();
        } else {
          await PaymentTransactionCache.create({
            transactionId: payload.transactionId,
            ...upsertData,
          });
        }
        return true; // Success, safely return so isolated consumer can commit offset
      } catch (error) {
        attempts++;
        logger.warn(
          { err: error, attempt: attempts, transactionId: payload.transactionId },
          'Failed to upsert payment transaction cache, retrying...',
        );

        if (attempts >= maxRetries) {
          logger.error(
            { err: error, transactionId: payload.transactionId },
            'Permanently failed to upsert payment transaction cache after retries. Requires manual intervention or cron reconciliation.',
          );

          // Return true so we don't endlessly block the isolated partition loop.
          // The permanent failure must be handled by the reconciliation cron job.
          return true;
        }

        // Exponential backoff: 1s, 2s, 4s, 8s...
        const backoffMs = Math.pow(2, attempts - 1) * 1000;
        await new Promise((resolve) => setTimeout(resolve, backoffMs));
      }
    }

    return true;
  }
}
