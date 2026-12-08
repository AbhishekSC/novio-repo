import { DateTime } from 'luxon';
import { KafkaTopic } from '#contracts/enums/kafka_topic';
import { type KafkaTopicHandler } from '#types/kafka_handler';
import { RewardsSourceEnum, RewardsTransactionPurposeEnum, RewardsTransactionTypeEnum } from '#contracts/enums/rewards';
import EarnedRewardsQueueLog from '#models/earned_rewards_queue_log';
import RewardsTransactionService from '#services/rewards_transaction_service';
import EarnAckProducer from '#producers/earn_ack_producer';

// Matches customer-api's real SbmEarnedCoinTransactionsType shape — an array
// of point entries, summed to get the total, not a single pre-computed number.
export type EarnedRewardsPayloadType = {
  customerId: number;
  source: RewardsSourceEnum;
  earnedDate: string;
  sourceReference: string;
  payload: { points_type: Array<{ value: number | string }> };
  // novio-api's own EarnedRewardsQueueLog id (a different table of the same
  // name in that repo) — the ack below is keyed by this, not by the local
  // queueLog created in this method.
  earnedRewardsQueueLogId: number;
};

export class EarnedRewardsHandler implements KafkaTopicHandler {
  public readonly topic = KafkaTopic.REWARDS.EARN_TRIGGER;

  public async process(rawPayload: Record<string, unknown>): Promise<boolean> {
    const { customerId, source, earnedDate, sourceReference, payload, earnedRewardsQueueLogId } =
      rawPayload as EarnedRewardsPayloadType;

    // Guard against a genuinely duplicate Kafka delivery of the SAME message —
    // distinct from revertRewardsEarnedTransactions below, which handles a NEW,
    // corrected message for the same day (a real resend with updated totals).
    let queueLog: EarnedRewardsQueueLog;
    try {
      queueLog = await EarnedRewardsQueueLog.create({
        customerId,
        source,
        sourceReference,
        payload: rawPayload,
        rewardsEarnedDate: earnedDate ? DateTime.fromISO(earnedDate) : null,
        processed: false,
        error: false,
        retryCount: 0,
      });
    } catch (error) {
      const pgError = error as { code?: string };
      if (pgError.code !== '23505') {
        await EarnAckProducer.send({
          earnedRewardsQueueLogId,
          success: false,
          errorMessage: error instanceof Error ? error.message : String(error),
        });
        throw error;
      }

      // A row for this (source, sourceReference) already exists — but that
      // alone doesn't mean it succeeded. It used to be acked as success
      // unconditionally here, which meant a retry after a GENUINE failure
      // (the row was created, then crediting threw) was permanently told
      // "credited" without ever actually crediting. Only a row that's
      // actually processed=true is a real duplicate; anything else must
      // fall through and retry the real work below, exactly like the
      // original customer-api queue's `if (processed) return true` guard.
      const existing = await EarnedRewardsQueueLog.query()
        .where({ source, sourceReference })
        .first();

      if (existing?.processed) {
        await EarnAckProducer.send({ earnedRewardsQueueLogId, success: true });
        return true;
      }

      if (!existing) {
        // Lost a race against another delivery that's since deleted its row
        // (shouldn't normally happen) — safest is to let Kafka redeliver.
        await EarnAckProducer.send({
          earnedRewardsQueueLogId,
          success: false,
          errorMessage: `Duplicate-key race with no resolvable row for ${source}/${sourceReference}`,
        });
        throw error;
      }

      queueLog = existing;
      queueLog.merge({ retryCount: (queueLog.retryCount ?? 0) + 1 });
      await queueLog.save();
    }

    try {
      const totalCoinsEarned = (payload?.points_type ?? []).reduce(
        (sum, entry) => sum + (Number(entry.value) || 0),
        0,
      );

      if (!totalCoinsEarned) {
        queueLog.merge({ processed: true, processedAt: DateTime.local() });
        await queueLog.save();
        await EarnAckProducer.send({ earnedRewardsQueueLogId, success: true });
        return true;
      }

      const earnedDateJs = earnedDate ? new Date(earnedDate) : new Date();

      // Real logic: revert any previous same-day earn for this customer/source
      // before crediting the new total — a corrected resend replaces, not adds.
      await RewardsTransactionService.revertRewardsEarnedTransactions({
        customerId,
        source,
        earnedDate: earnedDateJs,
      });

      const { rewardsTransaction } = await RewardsTransactionService.creditRewardsTransaction({
        customerId,
        source,
        coins: Math.round(totalCoinsEarned),
        type: RewardsTransactionTypeEnum.CREDIT,
        purpose: RewardsTransactionPurposeEnum.REWARDS_EARNED,
        earnedDate: earnedDateJs,
      });

      queueLog.merge({
        processed: true,
        processedAt: DateTime.local(),
        rewardTransactionId: rewardsTransaction.id,
      });
      await queueLog.save();

      await EarnAckProducer.send({ earnedRewardsQueueLogId, success: true });
      return true;
    } catch (error) {
      // Tell novio-api this batch genuinely failed here (not just "we
      // forwarded it"), then rethrow. base_kafka_consumer.ts dead-letters
      // this and commits anyway rather than leaving Kafka to redeliver it —
      // retried going forward only via `kafka:replay-dead-letters` or a
      // fresh resend from novio-api, not raw Kafka redelivery. Either way,
      // revertRewardsEarnedTransactions+creditRewardsTransaction is safe to
      // repeat for the same customer/source/earnedDate.
      await EarnAckProducer.send({
        earnedRewardsQueueLogId,
        success: false,
        errorMessage: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }
}
