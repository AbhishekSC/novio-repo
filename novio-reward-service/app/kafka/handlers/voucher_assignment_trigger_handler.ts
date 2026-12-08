import { KafkaTopic } from '#contracts/enums/kafka_topic';
import { type KafkaTopicHandler } from '#types/kafka_handler';
import VoucherAssignmentService, {
  type VoucherAssignmentTriggerPayloadType,
} from '#services/voucher_assignment_service';

// customer-api's payment webhook forwards a successful voucher-purchase
// payment result here — the assignment worker (Edenred/QwikCilver/Hubble
// calls, CustomerReward/RewardsAssignmentQueueLog writes) now runs entirely
// in this service, faithfully porting customer-api's RewardsAssignmentQueue.
export class VoucherAssignmentTriggerHandler implements KafkaTopicHandler {
  public readonly topic = KafkaTopic.REWARDS.VOUCHER_ASSIGNMENT_TRIGGER;

  public async process(rawPayload: Record<string, unknown>): Promise<boolean> {
    const payload = rawPayload as VoucherAssignmentTriggerPayloadType;
    // retryOrCreateAssignment (not processAssignmentTrigger) so this entry
    // point is idempotent against true message redelivery: customer-api's
    // transactional-outbox retry can legitimately republish the same trigger
    // event (e.g. Kafka committed the message but the ack back was lost), and
    // a bare processAssignmentTrigger() would try to insert a second row,
    // hit tbl_rewards_assignment_queue_logs' unique(transaction_id)
    // constraint, throw, and wedge this partition forever (the offset never
    // commits on a thrown error) instead of cleanly no-op'ing. Finding the
    // existing row and re-running process() on it is always safe — process()
    // itself only acts on rows still `processed=false`.
    return VoucherAssignmentService.retryOrCreateAssignment(payload);
  }
}
