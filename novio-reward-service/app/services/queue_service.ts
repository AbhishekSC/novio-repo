import { RewardBlockListConsumer } from '#consumers/reward_block_list_consumer';

import { CoreGroupConsumer } from '#consumers/core_group_consumer';
import { EarnedRewardsHandler } from '#kafkaHandler/earned_rewards_handler';
import { UpiRewardHandler } from '#kafkaHandler/upi_reward_handler';
import { DcbEarnedRewardsHandler } from '#kafkaHandler/dcb_earned_rewards_handler';
import { EarnCreditHandler } from '#kafkaHandler/earn_credit_handler';
import { PromoEarnCreditHandler } from '#kafkaHandler/promo_earn_credit_handler';
import { VoucherAssignmentTriggerHandler } from '#kafkaHandler/voucher_assignment_trigger_handler';
import { CustomerCardTierHandler } from '#kafkaHandler/customer_card_tier_handler';
import { BurnCancelHandler } from '#kafkaHandler/burn_cancel_handler';
import { BurnCompletionTriggerHandler } from '#kafkaHandler/burn_completion_trigger_handler';
import { UsageSyncResultHandler } from '#kafkaHandler/usage_sync_result_handler';
import { PaymentRefundConfirmedHandler } from '#kafkaHandler/payment_refund_confirmed_handler';
import { InvoiceDocumentSyncHandler } from '#kafkaHandler/invoice_document_sync_handler';
import { BookingPaymentCallbackHandler } from '#kafkaHandler/booking_payment_callback_handler';
import { OnArrivalWebhookHandler } from '#kafkaHandler/onarrival_webhook_handler';
import { OnArrivalNotificationHandler } from '#kafkaHandler/onarrival_notification_handler';
import { OnArrivalOutboundWebhookHandler } from '#kafkaHandler/onarrival_outbound_webhook_handler';
import { PaymentTransactionCacheHandler } from '#kafkaHandler/payment_transaction_cache_handler';
import { PaymentCacheConsumer } from '#consumers/payment_cache_consumer';
import { OnArrivalOutboundWebhookConsumer } from '#consumers/onarrival_outbound_webhook_consumer';
import { KafkaGroupId } from '#contracts/enums/kafka_topic';
import UsageSyncBackProducer from '#producers/usage_sync_back_producer';
import OnArrivalWebhookProducer from '#producers/onarrival_webhook_producer';
import OnArrivalNotificationProducer from '#producers/onarrival_notification_producer';
import OnArrivalOutboundWebhookProducer from '#producers/onarrival_outbound_webhook_producer';

class QueueService {
  private readonly producers = [
    UsageSyncBackProducer,
    OnArrivalWebhookProducer,
    OnArrivalNotificationProducer,
    OnArrivalOutboundWebhookProducer,
  ];

  private readonly paymentCacheConsumer = new PaymentCacheConsumer(new PaymentTransactionCacheHandler());

  private readonly rewardBlockListConsumer = new RewardBlockListConsumer();

  // Isolated from the shared group below — see
  // KafkaGroupId.ONARRIVAL_OUTBOUND_WEBHOOK_GROUP's own comment.
  private readonly onArrivalOutboundWebhookConsumer = new OnArrivalOutboundWebhookConsumer(
    new OnArrivalOutboundWebhookHandler(),
  );

  // Isolated from the shared group below too — processWithRetry on these two
  // has the identical blocking shape (recursive 60s-delay retry, up to 5
  // attempts). Confirmed live: a stuck inbound webhook retry starved an
  // unrelated UPI earn-credit message on NOVIO_REWARD_GROUP during a Postman
  // load test. Shares ONE group between the two (lower blast-radius concern
  // than the outbound case — both are inbound OnArrival event ingestion, not
  // mixed with the earn/burn/booking-callback topics), not a separate group each.
  private readonly onArrivalInboundConsumer = new CoreGroupConsumer(KafkaGroupId.ONARRIVAL_INBOUND_GROUP, [
    new OnArrivalWebhookHandler(),
    new OnArrivalNotificationHandler(),
  ]);

  private readonly voucherAssignmentConsumer = new CoreGroupConsumer(KafkaGroupId.VOUCHER_ASSIGNMENT_GROUP, [
    new VoucherAssignmentTriggerHandler(),
  ]);

  private readonly consumers = new CoreGroupConsumer(KafkaGroupId.NOVIO_REWARD_GROUP, [
    new EarnedRewardsHandler(),
    new UpiRewardHandler(),
    new DcbEarnedRewardsHandler(),
    new EarnCreditHandler(),
    new PromoEarnCreditHandler(),
    new CustomerCardTierHandler(),
    new BurnCancelHandler(),
    new BurnCompletionTriggerHandler(),
    new UsageSyncResultHandler(),
    new PaymentRefundConfirmedHandler(),
    new InvoiceDocumentSyncHandler(),
    new BookingPaymentCallbackHandler(),
  ]);

  async startQueue(): Promise<void> {
    await Promise.all([
      this.consumers.connect(),
      this.voucherAssignmentConsumer.connect(),
      this.paymentCacheConsumer.connect(),
      this.rewardBlockListConsumer.connect(),
      this.onArrivalOutboundWebhookConsumer.connect(),
      this.onArrivalInboundConsumer.connect(),
      ...this.producers.map((p) => p.connect()),
    ]);
  }

  async stopQueue(): Promise<void> {
    await Promise.all([
      this.consumers.disconnect(),
      this.voucherAssignmentConsumer.disconnect(),
      this.paymentCacheConsumer.disconnect(),
      this.rewardBlockListConsumer.disconnect(),
      this.onArrivalOutboundWebhookConsumer.disconnect(),
      this.onArrivalInboundConsumer.disconnect(),
      ...this.producers.map((p) => p.disconnect()),
    ]);
  }
}

export default new QueueService();
