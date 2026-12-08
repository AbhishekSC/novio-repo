import db from '@adonisjs/lucid/services/db';
import { KafkaTopic } from '#contracts/enums/kafka_topic';
import { type KafkaTopicHandler } from '#types/kafka_handler';
import { RewardsSourceEnum, RewardsTransactionPurposeEnum, RewardsTransactionTypeEnum } from '#contracts/enums/rewards';
import { type RewardsTransactionMetaType } from '#models/rewards_transaction';
import RewardsTransactionService from '#services/rewards_transaction_service';
import DcbEarnAckProducer from '#producers/dcb_earn_ack_producer';

// Faithful port of the DCB branch of customer-api's DcbEarnedRewardsQueue.process()
// (per-valid-row loop) — customer-api still owns the file download/parse/row
// bookkeeping/report-email entirely; it only forwards this per-row payload
// after resolving DcbCustomerDetail.entityId -> customerId.
export type DcbEarnedRewardsPayloadType = {
  customerId: number;
  earnedDate: string;
  coins: number;
  dcbTransactionId: string;
  dcbEntityId: string;
  rowId: number;
  meta: RewardsTransactionMetaType;
};

export class DcbEarnedRewardsHandler implements KafkaTopicHandler {
  public readonly topic = KafkaTopic.REWARDS.DCB_EARN_TRIGGER;

  public async process(rawPayload: Record<string, unknown>): Promise<boolean> {
    const { customerId, earnedDate, coins, dcbTransactionId, dcbEntityId, rowId, meta } =
      rawPayload as DcbEarnedRewardsPayloadType;
    const earnedDateJs = new Date(earnedDate);

    try {
      await db.transaction(async (trx) => {
        await RewardsTransactionService.revertRewardsEarnedTransactions(
          {
            customerId,
            source: RewardsSourceEnum.DCB,
            earnedDate: earnedDateJs,
            dcbTransactionId,
            dcbEntityId,
          },
          trx,
        );

        await RewardsTransactionService.creditRewardsTransaction(
          {
            customerId,
            source: RewardsSourceEnum.DCB,
            coins,
            type: RewardsTransactionTypeEnum.CREDIT,
            purpose: RewardsTransactionPurposeEnum.REWARDS_EARNED,
            earnedDate: earnedDateJs,
            dcbTransactionId,
            dcbEntityId,
            meta,
          },
          trx,
        );
      });
    } catch (error) {
      // Tell novio-api this row genuinely failed here (not just "we forwarded
      // it"), then rethrow so Kafka's own redelivery still gets a chance —
      // the revert-then-recredit above is safe to repeat for the same
      // dcbTransactionId+dcbEntityId. If a later retry succeeds, the success
      // ack that follows is what novio-api treats as authoritative.
      await DcbEarnAckProducer.send({
        rowId,
        dcbTransactionId,
        dcbEntityId,
        success: false,
        errorMessage: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }

    await DcbEarnAckProducer.send({ rowId, dcbTransactionId, dcbEntityId, success: true });
    return true;
  }
}
