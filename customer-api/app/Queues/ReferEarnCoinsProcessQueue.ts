import { DateTime } from 'luxon';
import Customer from 'App/Models/Customer';
import ReferEarnCoinsProcessQueueLog from 'App/Models/ReferEarnCoinsProcessQueueLog';
import Utils from 'App/Utils/Utils';
import { BaseKafkaQueue } from './BaseKafkaQueue';
import ReferralRewardTransaction from 'App/Models/ReferralRewardTransaction';
import RewardServicePromoEarnCreditProducer from 'App/Kafka/Producers/RewardServicePromoEarnCreditProducer';

type PayloadType = {
  recordId: number;
};

export type ReferEarnCoinsProcessQueueOptionsType = {
  customerId: number;
  referralEarnTransactionId: number;
  params?: Record<string, unknown>;
};

class ReferEarnCoinsProcessQueue extends BaseKafkaQueue<PayloadType> {
  protected async storeError({ recordId }: PayloadType, error: string): Promise<void> {
    const log = await ReferEarnCoinsProcessQueueLog.find(recordId);
    if (!log) {
      return;
    }

    const retryCount = (log.retryCount || 0) + 1;
    await ReferEarnCoinsProcessQueueLog.validateUpdate(log.id, {
      retryCount,
      error: true,
      errorAt: DateTime.now(),
      errorDetails: error,
    });
  }

  public async send(options: ReferEarnCoinsProcessQueueOptionsType): Promise<void> {
    const log = await ReferEarnCoinsProcessQueueLog.validateCreate({
      customerId: options.customerId,
      referralEarnTransactionId: options.referralEarnTransactionId,
      params: options.params,
      retryCount: 0,
      processed: false,
      error: false,
    });

    try {
      await this.add({ recordId: log.id });
    } catch (error) {
      await this.storeError({ recordId: log.id }, Utils.collectionToString(error.messages || error.message || error));
    }
  }

  public async retry({ recordId }: PayloadType): Promise<void> {
    try {
      await this.add({ recordId });
    } catch (error) {
      await this.storeError({ recordId }, Utils.collectionToString(error.messages || error.message || error));
    }
  }

  public async process({ recordId }: PayloadType): Promise<boolean> {
    const log = await ReferEarnCoinsProcessQueueLog.find(recordId);
    if (!log) {
      return false;
    }

    if (log.processed || log.awaitingRewardServiceAck) {
      return true;
    }

    try {
      const [customer, referralTransaction] = await Promise.all([
        Customer.find(log.customerId),
        ReferralRewardTransaction.findOneBy({ id: log.referralEarnTransactionId }),
      ]);

      if (!customer) {
        throw new Error('Customer not found');
      }

      if (!referralTransaction) {
        throw new Error('Refer earn transaction not found');
      }

      if (referralTransaction.novioCoinProcessed) {
        await ReferEarnCoinsProcessQueueLog.validateUpdate(log.id, {
          processed: true,
          processedAt: DateTime.now(),
          error: false,
          remarks: 'Novio coins already processed for this transaction',
        });
        return true;
      }

      if (referralTransaction.novioCoin <= 0) {
        await ReferEarnCoinsProcessQueueLog.validateUpdate(log.id, {
          processed: true,
          processedAt: DateTime.now(),
          error: false,
          remarks: 'No coins to process for this transaction',
        });
        return true;
      }
      // Coin-ledger crediting (including the Promo bucket it creates) has
      // migrated to novio-reward-service. balanceBefore/After tracking,
      // RewardsSummaryService analytics events, and the automatic
      // post-credit milestone-bonus check all depended on the local
      // RewardsTransaction row this used to create — same documented gap
      // as the other migrated EARN paths, not something new to this one.
      await RewardServicePromoEarnCreditProducer.send({
        customerId: customer.id,
        coins: referralTransaction.novioCoin,
        source: 'Refer and Earn',
        startDate: DateTime.now().startOf('day').toISO() as string,
        endDate: DateTime.now().plus({ months: 6 }).endOf('day').toISO() as string,
        sourceReference: `referral-${referralTransaction.id}`,
      });

      // A successful publish only means reward-service received it, not that
      // it actually credited the coins — novioCoinProcessed/processed are
      // only finalized once PromoEarnAckConsumerHandler hears the real
      // outcome back (mirrors the DCB/SBM earn ack fix).
      await ReferEarnCoinsProcessQueueLog.validateUpdate(log.id, {
        awaitingRewardServiceAck: true,
      });

      return true;
    } catch (error) {
      await this.storeError({ recordId: log.id }, Utils.collectionToString(error.messages || error.message || error));
      return false;
    }
  }
}

export default new ReferEarnCoinsProcessQueue();
