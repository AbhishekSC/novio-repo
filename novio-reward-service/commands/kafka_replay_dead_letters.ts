import { BaseCommand, flags } from '@adonisjs/core/ace';
import { DateTime } from 'luxon';
import KafkaDeadLetter from '#models/kafka_dead_letter';
import { type KafkaTopicHandler } from '#types/kafka_handler';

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
import RewardBlockListSyncHandler from '#kafkaHandler/reward_block_list_sync_handler';

// Closes the other half of the KafkaDeadLetter fix (see
// base_kafka_consumer.ts's recordFailureAndCommit): recording a failed
// message stopped it from vanishing silently, but nothing ever read the
// table back — a failed cancel, completion, or refund just sat there
// unresolved forever until a human noticed. This re-runs every unresolved
// row through the SAME handler.process() the live consumer would have
// called, exactly as if it were being delivered again, and marks it
// resolved only if that handler now returns true.
//
// Mirrors queue_service.ts's own handler registry — every topic that
// reward-service's consumers subscribe to must have an entry here too, or a
// dead letter for it can never be replayed. New handler added to
// queue_service.ts? Add it here as well.
export default class KafkaReplayDeadLetters extends BaseCommand {
  public static commandName = 'kafka:replay-dead-letters';
  public static description = 'Re-run unresolved Kafka dead letters through their original handler';
  public static options = { startApp: true };

  @flags.number({ description: 'Max rows to replay in this run', default: 100 })
  declare limit: number;

  private readonly handlersByTopic: Map<string, KafkaTopicHandler> = new Map(
    (
      [
        new EarnedRewardsHandler(),
        new UpiRewardHandler(),
        new DcbEarnedRewardsHandler(),
        new EarnCreditHandler(),
        new PromoEarnCreditHandler(),
        new VoucherAssignmentTriggerHandler(),
        new CustomerCardTierHandler(),
        new BurnCancelHandler(),
        new BurnCompletionTriggerHandler(),
        new UsageSyncResultHandler(),
        new PaymentRefundConfirmedHandler(),
        new InvoiceDocumentSyncHandler(),
        new BookingPaymentCallbackHandler(),
        new OnArrivalWebhookHandler(),
        new OnArrivalNotificationHandler(),
        new OnArrivalOutboundWebhookHandler(),
        new PaymentTransactionCacheHandler(),
        RewardBlockListSyncHandler,
      ] as KafkaTopicHandler[]
    ).map((handler) => [handler.topic, handler]),
  );

  public async run(): Promise<void> {
    const deadLetters = await KafkaDeadLetter.query()
      .where('resolved', false)
      .orderBy('id', 'asc')
      .limit(this.limit);

    if (deadLetters.length === 0) {
      this.logger.success('No unresolved dead letters to replay');
      return;
    }

    let resolvedCount = 0;
    let stillFailingCount = 0;
    let skippedCount = 0;

    for (const deadLetter of deadLetters) {
      const handler = this.handlersByTopic.get(deadLetter.topic);

      if (!handler) {
        this.logger.warning(`No registered handler for topic "${deadLetter.topic}" (dead letter ${deadLetter.id}) — skipping`);
        skippedCount++;
        continue;
      }

      try {
        const processed = await handler.process(deadLetter.payload);

        if (processed) {
          deadLetter.merge({
            resolved: true,
            resolvedAt: DateTime.local(),
            retryCount: deadLetter.retryCount + 1,
          });
          await deadLetter.save();
          resolvedCount++;
        } else {
          deadLetter.merge({ retryCount: deadLetter.retryCount + 1 });
          await deadLetter.save();
          stillFailingCount++;
        }
      } catch (error) {
        deadLetter.merge({
          retryCount: deadLetter.retryCount + 1,
          errorDetails: error instanceof Error ? error.message : String(error),
        });
        await deadLetter.save();
        stillFailingCount++;
      }
    }

    this.logger.success(
      `Replayed ${deadLetters.length} dead letter(s): ${resolvedCount} resolved, ${stillFailingCount} still failing, ${skippedCount} skipped (no handler)`,
    );
  }
}
