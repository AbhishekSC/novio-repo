import EarnedRewardsQueueLog from 'App/Models/EarnedRewardsQueueLog';
import CustomerService from 'App/Services/CustomerService';
import { SbmEarnedCoinTransactionsType } from 'App/Services/EarnedRewardsService';
import RewardServiceEarnTriggerProducer from 'App/Kafka/Producers/RewardServiceEarnTriggerProducer';
import { RewardsSourceEnum } from 'Contracts/enums/Rewards';
import { DateTime } from 'luxon';
import { BaseKafkaQueue } from './BaseKafkaQueue';

export type EarnedRewardsPayloadType = {
  earnedRewardsQueueLogId: number;
};

export type EarnedRewardsQueueOptionsType = {
  payload: SbmEarnedCoinTransactionsType | Record<string, unknown>;
  rewardsEarnedDate: Date;
  source: RewardsSourceEnum;
  sourceRewardsQueueLogId: number;
};

class EarnedRewardsQueue extends BaseKafkaQueue<EarnedRewardsPayloadType> {
  protected async storeError(
    { earnedRewardsQueueLogId }: EarnedRewardsPayloadType,
    errorDetails: Record<string, unknown>,
  ): Promise<void> {
    await EarnedRewardsQueueLog.validateUpdate(earnedRewardsQueueLogId, {
      error: true,
      errorAt: DateTime.local(),
      errorDetails: { error: errorDetails },
    });
  }

  public async send(options: EarnedRewardsQueueOptionsType): Promise<void> {
    const earnedRewardsQueueLog = await EarnedRewardsQueueLog.validateCreate({
      ...options,
      retryCount: 0,
    });
    try {
      await this.add({ earnedRewardsQueueLogId: earnedRewardsQueueLog.id });
    } catch (error) {
      Object.assign(earnedRewardsQueueLog, {
        error: true,
        errorAt: DateTime.local(),
        errorDetails: { error },
      });
      await earnedRewardsQueueLog.save();
    }
  }

  public async process({ earnedRewardsQueueLogId }: EarnedRewardsPayloadType): Promise<boolean> {
    const earnedRewardsQueueLog = await EarnedRewardsQueueLog.find(earnedRewardsQueueLogId);
    if (!earnedRewardsQueueLog) {
      return false;
    }

    if (earnedRewardsQueueLog.processed) {
      return true;
    }

    try {
      switch (earnedRewardsQueueLog.source) {
        case RewardsSourceEnum.SBM:
          const userCoinDetails = earnedRewardsQueueLog.payload;
          const customerMobile = userCoinDetails.user;

          const customer = await CustomerService.getCustomerByMobile(Number(customerMobile));

          if (!customer) {
            throw 'Customer not found.';
          }

          const payload = earnedRewardsQueueLog.payload;

          // Coin-ledger crediting has migrated to novio-reward-service; this
          // queue keeps its own bookkeeping (EarnedRewardsQueueLog) but no
          // longer credits locally — it forwards the resolved payload instead.
          // sourceReference scopes reward-service's idempotency check to this
          // exact (batch, customer) pair, since SBM's payload has no per-customer
          // reference of its own. A successful publish here only means
          // reward-service received it, not that it credited it — the row
          // stays awaitingRewardServiceAck until EarnAckConsumerHandler hears
          // the real outcome back (mirrors the DCB earn ack fix).
          await RewardServiceEarnTriggerProducer.send({
            customerId: customer.id,
            source: earnedRewardsQueueLog.source,
            earnedDate: earnedRewardsQueueLog.rewardsEarnedDate.toISOString(),
            sourceReference: `${earnedRewardsQueueLog.sourceRewardsQueueLogId}-${customerMobile}`,
            payload,
            earnedRewardsQueueLogId: earnedRewardsQueueLog.id,
          });

          Object.assign(earnedRewardsQueueLog, {
            customerId: customer.id,
            awaitingRewardServiceAck: true,
          });

          await earnedRewardsQueueLog.save();
          return true;

        default:
          throw 'Source is not in queue';
      }
    } catch (error) {
      await this.storeError({ earnedRewardsQueueLogId: earnedRewardsQueueLog.id }, error);
      return false;
    }
  }

  public async retry({ earnedRewardsQueueLogId }: EarnedRewardsPayloadType): Promise<void> {
    try {
      await this.add({ earnedRewardsQueueLogId });
    } catch (error) {
      await EarnedRewardsQueueLog.validateUpdate(earnedRewardsQueueLogId, {
        error: true,
        errorAt: DateTime.local(),
        errorDetails: { error },
      });
    }
  }
}

export default new EarnedRewardsQueue();
