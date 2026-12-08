import { KafkaTopic } from '#contracts/enums/kafka_topic';
import { type KafkaTopicHandler } from '#types/kafka_handler';
import VoucherAssignmentService from '#services/voucher_assignment_service';
import logger from '@adonisjs/core/services/logger';

export type InvoiceDocumentSyncPayloadType = {
  customerRewardId: number;
  documentId: number;
};

// Pure cache update, no state decision — safe to no-op if the row is
// somehow already gone, and safe to redeliver (setInvoiceDocumentId just
// overwrites the same column with the same value on a retry).
export class InvoiceDocumentSyncHandler implements KafkaTopicHandler {
  public readonly topic = KafkaTopic.REWARDS.INVOICE_DOCUMENT_SYNC;

  public async process(rawPayload: Record<string, unknown>): Promise<boolean> {
    const payload = rawPayload as InvoiceDocumentSyncPayloadType;
    if (!payload.customerRewardId || !payload.documentId) {
      return true;
    }

    try {
      await VoucherAssignmentService.setInvoiceDocumentId(payload.customerRewardId, payload.documentId);
      return true;
    } catch (error) {
      logger.error(
        { err: error, customerRewardId: payload.customerRewardId },
        `Error processing InvoiceDocumentSyncHandler for customerRewardId: ${payload.customerRewardId}`,
      );
      return false;
    }
  }
}
