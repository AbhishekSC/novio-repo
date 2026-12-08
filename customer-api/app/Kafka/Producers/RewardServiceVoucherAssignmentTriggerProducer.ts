import { KafkaTopic } from 'App/Kafka/contract/enum';
import { BaseKafkaProducer } from '../KafkaProducer';
import Event from '@ioc:Adonis/Core/Event';
import { VoucherPartnerEnum } from 'Contracts/enums/Vouchers';

// Carries customer profile (name/mobile) directly — reward-service needs it
// only for the QwikCilver order-creation request and a "customer exists"
// guard, and customer-api already has it on hand here, so sending it avoids
// a live HTTP round-trip back for it on every single assignment-worker run.
// reward-service persists it onto RewardsAssignmentQueueLog at creation time,
// so a later retry reads it back off that row rather than needing this
// event's original payload replayed.
export type RewardServiceVoucherAssignmentTriggerPayloadType = {
  customerId: number;
  voucherId: string;
  transactionId: number;
  voucherPartner: VoucherPartnerEnum;
  // reward-service's own RewardsTransaction id for this purchase's HOLD
  // (PaymentTransaction.rewardServiceTransactionId) — needed so the
  // assignment worker can call complete()/markRefundInitiated() in-process.
  rewardTransactionId: number | null;
  customerName: string | null;
  mobileNumber: string | null;
};

class RewardServiceVoucherAssignmentTriggerProducer extends BaseKafkaProducer {
  protected get topics(): string[] {
    return [KafkaTopic.REWARDS.VOUCHER_ASSIGNMENT_TRIGGER];
  }

  public async send(payload: RewardServiceVoucherAssignmentTriggerPayloadType): Promise<void> {
    try {
      await this.publish(KafkaTopic.REWARDS.VOUCHER_ASSIGNMENT_TRIGGER, payload);
    } catch (error) {
      Event.emit('log-object', { error, context: 'kafka', message: 'Error sending to queue' });
    }
  }

  // Used by KafkaOutboxService.tryPublish — unlike send(), this rethrows so
  // the caller can mark the outbox row as errored (and leave it for
  // kafka:outbox-retry) instead of the failure being silently logged and lost.
  public async publishOrThrow(payload: RewardServiceVoucherAssignmentTriggerPayloadType): Promise<void> {
    await this.publish(KafkaTopic.REWARDS.VOUCHER_ASSIGNMENT_TRIGGER, payload);
  }
}

export default new RewardServiceVoucherAssignmentTriggerProducer();
