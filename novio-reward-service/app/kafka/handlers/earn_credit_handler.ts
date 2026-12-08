import { DateTime } from 'luxon';
import db from '@adonisjs/lucid/services/db';
import { KafkaTopic } from '#contracts/enums/kafka_topic';
import { type KafkaTopicHandler } from '#types/kafka_handler';
import {
  RewardsSourceEnum,
  RewardsTransactionPurposeEnum,
  RewardsTransactionTypeEnum,
} from '#contracts/enums/rewards';
import EarnedRewardsQueueLog from '#models/earned_rewards_queue_log';
import RewardsTransactionService from '#services/rewards_transaction_service';
import EarnAckProducer from '#producers/earn_ack_producer';

// Faithful port of customer-api's IobWebhookQueue BANKING_CREDIT_CARD_REWARDS
// branch — a plain credit call, no revert/summing/cap-check (that revert
// call is commented out in the real code today). Reuses the exact same
// dedup+ack mechanism as EarnedRewardsHandler (SBM) — EarnedRewardsQueueLog's
// unique (source, source_reference) constraint, plus EARN_ACK — rather than
// inventing a new one, since both are plain-credit forwards with the same
// "redelivery must never double-credit" requirement. Also reused by
// OnArrival's creditEarnedCoins (source: FLIGHTS, purpose: FLIGHT_EARNED).
export type EarnCreditPayloadType = {
  customerId: number;
  source: RewardsSourceEnum;
  coins: number;
  type: RewardsTransactionTypeEnum;
  purpose: RewardsTransactionPurposeEnum;
  earnedDate: string;
  sourceReference: string;
  // novio-api's own EarnedRewardsQueueLog id (a different table of the same
  // name in that repo) — the ack below is keyed by this, not by the local
  // queueLog created in this method.
  earnedRewardsQueueLogId: number;
};

export class EarnCreditHandler implements KafkaTopicHandler {
  public readonly topic = KafkaTopic.REWARDS.EARN_CREDIT;

  public async process(rawPayload: Record<string, unknown>): Promise<boolean> {
    const payload = rawPayload as EarnCreditPayloadType;
    const { customerId, source, coins, type, purpose, earnedDate, sourceReference, earnedRewardsQueueLogId } =
      payload;

    // Guard against a genuinely duplicate Kafka delivery of the SAME event.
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
      // actually processed=true (or already has a credited
      // rewardTransactionId — the narrow window where credit succeeded but
      // marking processed=true then failed) is a real duplicate; anything
      // else must fall through and retry the real credit below — this
      // handler has no revert step, so creditRewardsTransaction is only
      // safe to call once per queueLog row.
      const existing = await EarnedRewardsQueueLog.query()
        .where({ source, sourceReference })
        .first();

      if (existing?.processed || existing?.rewardTransactionId) {
        if (existing && !existing.processed) {
          existing.merge({ processed: true, processedAt: DateTime.local() });
          await existing.save();
        }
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
      // rewardTransactionId must land in the SAME transaction as the credit
      // itself, not a separate save() afterward — otherwise the credit can
      // commit (coins genuinely move) and then that second save() can still
      // fail on its own, leaving processed=false AND rewardTransactionId
      // empty: indistinguishable from a row that never credited at all. A
      // retry reading that row would credit a second time. One transaction,
      // one commit, both or neither.
      const trx = await db.transaction();
      try {
        const { rewardsTransaction } = await RewardsTransactionService.creditRewardsTransaction(
          {
            customerId,
            source,
            coins,
            type,
            purpose,
            earnedDate: new Date(earnedDate),
          },
          trx,
        );

        queueLog.merge({
          processed: true,
          processedAt: DateTime.local(),
          rewardTransactionId: rewardsTransaction.id,
        });
        queueLog.useTransaction(trx);
        await queueLog.save();

        await trx.commit();
      } catch (error) {
        await trx.rollback();
        throw error;
      }

      await EarnAckProducer.send({ earnedRewardsQueueLogId, success: true });
      return true;
    } catch (error) {
      // Tell novio-api this event genuinely failed here (not just "we
      // forwarded it"), then rethrow. base_kafka_consumer.ts dead-letters
      // this and commits anyway rather than leaving Kafka to redeliver it —
      // retried going forward only via `kafka:replay-dead-letters` or a
      // fresh resend from novio-api, both of which hit the 23505 branch
      // above, same safe never-double-credits path.
      await EarnAckProducer.send({
        earnedRewardsQueueLogId,
        success: false,
        errorMessage: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }
}
