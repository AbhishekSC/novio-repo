import Database, { TransactionClientContract } from '@ioc:Adonis/Lucid/Database';
import { DateTime } from 'luxon';
import KafkaOutboxEvent from 'App/Models/KafkaOutboxEvent';
import RewardServiceVoucherAssignmentTriggerProducer, {
  RewardServiceVoucherAssignmentTriggerPayloadType,
} from 'App/Kafka/Producers/RewardServiceVoucherAssignmentTriggerProducer';
import RewardServiceBurnCompletionTriggerProducer, {
  RewardServiceBurnCompletionTriggerPayloadType,
} from 'App/Kafka/Producers/RewardServiceBurnCompletionTriggerProducer';
import RewardServiceInvoiceDocumentSyncProducer, {
  RewardServiceInvoiceDocumentSyncPayloadType,
} from 'App/Kafka/Producers/RewardServiceInvoiceDocumentSyncProducer';
import RewardServiceBookingPaymentCallbackProducer, {
  RewardServiceBookingPaymentCallbackPayloadType,
} from 'App/Kafka/Producers/RewardServiceBookingPaymentCallbackProducer';
import { KafkaTopic } from 'App/Kafka/contract/enum';
import MonitoringService from 'App/Services/MonitoringService';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';

// Transactional outbox for events that MUST survive a Kafka publish failing
// right after the DB state it describes has already committed. Call
// `enqueue()` inside the SAME transaction as that state change, commit, then
// call `tryPublish()` with the returned row (best-effort, outside the trx).
// A row left unpublished/errored is picked up later by the
// `kafka:outbox-retry` command — see commands/KafkaOutboxRetry.ts.
class KafkaOutboxService {
  public async enqueue(
    trx: TransactionClientContract,
    params: {
      paymentTransactionId: number;
      topic: string;
      payload: Record<string, unknown>;
    },
  ): Promise<KafkaOutboxEvent> {
    return KafkaOutboxEvent.create(
      {
        paymentTransactionId: params.paymentTransactionId,
        topic: params.topic,
        payload: params.payload,
        published: false,
        error: false,
        retryCount: 0,
      },
      { client: trx },
    );
  }

  public async enqueueVoucherAssignmentTrigger(
    trx: TransactionClientContract,
    paymentTransactionId: number,
    payload: RewardServiceVoucherAssignmentTriggerPayloadType,
  ): Promise<KafkaOutboxEvent> {
    return this.enqueue(trx, {
      paymentTransactionId,
      topic: KafkaTopic.REWARDS.VOUCHER_ASSIGNMENT_TRIGGER,
      payload,
    });
  }

  // bookingTransaction.transactionId is the real FK to PaymentTransaction.id
  // — same column, same meaning as every other outbox row, not an overload.
  public async enqueueBurnCompletionTrigger(
    trx: TransactionClientContract,
    paymentTransactionId: number,
    payload: RewardServiceBurnCompletionTriggerPayloadType,
  ): Promise<KafkaOutboxEvent> {
    return this.enqueue(trx, {
      paymentTransactionId,
      topic: KafkaTopic.REWARDS.BURN_COMPLETION_TRIGGER,
      payload,
    });
  }

  // No accompanying local business-state write to be atomic with here — by
  // the time this is called, the real fact (the PDF exists in S3) already
  // happened and can't be undone. Still worth the outbox's durability over a
  // bare producer.send(): if the publish itself fails, the row survives for
  // kafka:outbox-retry instead of the notification being silently lost.
  // customerRewardId fills the generic paymentTransactionId column — same
  // loose "what this event concerns" usage as bookingTransaction.transactionId
  // elsewhere in this table, not a real payment transaction.
  public async enqueueInvoiceDocumentSync(
    payload: RewardServiceInvoiceDocumentSyncPayloadType,
  ): Promise<KafkaOutboxEvent> {
    return Database.transaction(async (trx) => {
      return this.enqueue(trx, {
        paymentTransactionId: payload.customerRewardId,
        topic: KafkaTopic.REWARDS.INVOICE_DOCUMENT_SYNC,
        payload,
      });
    });
  }

  // No accompanying local business-state write here either (the gateway
  // webhook's own PaymentTransaction update already happened by the time
  // this is called) — same durability-without-atomicity reasoning as
  // invoice-sync above, but here the stakes are real money/booking state, so
  // the durable retry path matters more.
  public async enqueueBookingPaymentCallback(
    payload: RewardServiceBookingPaymentCallbackPayloadType,
  ): Promise<KafkaOutboxEvent> {
    return Database.transaction(async (trx) => {
      return this.enqueue(trx, {
        paymentTransactionId: payload.bookingTransactionId,
        topic: KafkaTopic.REWARDS.BOOKING_PAYMENT_CALLBACK,
        payload,
      });
    });
  }

  // Best-effort publish, called AFTER the enqueueing transaction has
  // committed. Never throws — a failure here just leaves the row for the
  // reconciliation sweep, same durability guarantee as if this call never
  // happened at all.
  public async tryPublish(row: KafkaOutboxEvent): Promise<void> {
    try {
      if (row.topic === KafkaTopic.REWARDS.VOUCHER_ASSIGNMENT_TRIGGER) {
        await RewardServiceVoucherAssignmentTriggerProducer.publishOrThrow(
          row.payload as unknown as RewardServiceVoucherAssignmentTriggerPayloadType,
        );
      } else if (row.topic === KafkaTopic.REWARDS.BURN_COMPLETION_TRIGGER) {
        await RewardServiceBurnCompletionTriggerProducer.publishOrThrow(
          row.payload as unknown as RewardServiceBurnCompletionTriggerPayloadType,
        );
      } else if (row.topic === KafkaTopic.REWARDS.INVOICE_DOCUMENT_SYNC) {
        await RewardServiceInvoiceDocumentSyncProducer.publishOrThrow(
          row.payload as unknown as RewardServiceInvoiceDocumentSyncPayloadType,
        );
      } else if (row.topic === KafkaTopic.REWARDS.BOOKING_PAYMENT_CALLBACK) {
        await RewardServiceBookingPaymentCallbackProducer.publishOrThrow(
          row.payload as unknown as RewardServiceBookingPaymentCallbackPayloadType,
        );
      } else {
        throw new Error(`KafkaOutboxService: no publisher wired for topic "${row.topic}"`);
      }
      row.published = true;
      row.publishedAt = DateTime.now();
      row.error = false;
      await row.save();
    } catch (error) {
      row.error = true;
      row.errorAt = DateTime.now();
      row.errorDetails = { message: error instanceof Error ? error.message : String(error) };
      row.retryCount += 1;
      await row.save();

      MonitoringService.logMetric({
        code: MonitoringCode.KAFKA_OUTBOX_EVENT,
        status: 'error',
        payload: { kafkaOutboxEventId: row.id, topic: row.topic, paymentTransactionId: row.paymentTransactionId },
        error: { message: `Outbox publish failed, will be retried by kafka:outbox-retry: ${row.errorDetails.message}` },
      });
    }
  }
}

export default new KafkaOutboxService();
