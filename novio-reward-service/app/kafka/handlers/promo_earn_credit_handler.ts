import { KafkaTopic } from '#contracts/enums/kafka_topic';
import { type KafkaTopicHandler } from '#types/kafka_handler';
import { type RewardsTransactionMetaType } from '#models/rewards_transaction';
import RewardsTransactionService from '#services/rewards_transaction_service';
import PromoEarnAckProducer from '#producers/promo_earn_ack_producer';

// Shared by referral earn, admin promo-coin uploads, and milestone bonus —
// all three call this same PROMO_EARNED branch in the real system.
export type PromoEarnCreditPayloadType = {
  customerId: number;
  coins: number;
  source: string;
  startDate: string;
  endDate: string;
  displayMessage?: string;
  meta?: RewardsTransactionMetaType;
  // Caller-supplied per-grant idempotency key (referral transaction id,
  // promo-upload row id, or milestone id+tier) — promo credits have no
  // natural transaction reference the way UPI/DCB do.
  sourceReference?: string;
};

export class PromoEarnCreditHandler implements KafkaTopicHandler {
  public readonly topic = KafkaTopic.REWARDS.PROMO_EARN_CREDIT;

  public async process(rawPayload: Record<string, unknown>): Promise<boolean> {
    const payload = rawPayload as PromoEarnCreditPayloadType;

    try {
      await RewardsTransactionService.creditPromoRewardsTransaction({
        customerId: payload.customerId,
        coins: payload.coins,
        source: payload.source,
        startDate: new Date(payload.startDate),
        endDate: new Date(payload.endDate),
        displayMessage: payload.displayMessage,
        meta: payload.meta,
        sourceReference: payload.sourceReference,
      });
    } catch (error) {
      // Two concurrent duplicate deliveries can both pass the
      // check-before-create in creditPromoRewardsTransaction and race to
      // insert — the partial unique index on (customerId, sourceReference)
      // for PROMO_EARNED rows is what actually prevents a double-grant;
      // this just makes the race's loser a no-op instead of an error.
      const pgError = error as { code?: string };
      if (pgError.code !== '23505') {
        if (payload.sourceReference) {
          await PromoEarnAckProducer.send({
            sourceReference: payload.sourceReference,
            customerId: payload.customerId,
            success: false,
            errorMessage: error instanceof Error ? error.message : String(error),
          });
        }
        throw error;
      }
    }

    if (payload.sourceReference) {
      await PromoEarnAckProducer.send({
        sourceReference: payload.sourceReference,
        customerId: payload.customerId,
        success: true,
      });
    }

    return true;
  }
}
