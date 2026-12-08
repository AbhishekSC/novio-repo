import { BaseKafkaQueue } from './BaseKafkaQueue';
import { DateTime } from 'luxon';
import ReferralRewardTransaction from 'App/Models/ReferralRewardTransaction';
import Utils from 'App/Utils/Utils';
import { REFER_EARN_MAX_RETRY_COUNT } from 'Contracts/constants/ReferEarn';
import MonitoringService from 'App/Services/MonitoringService';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import {
  ReferEarnPaymentStatusEnum,
  ReferEarnRecipientEnum,
  ReferEarnTransactionStatusEnum,
} from 'Contracts/enums/ReferEarnEnum';
import ReferEarnRewardRow from 'App/Models/ReferEarnRewardRow';
import ReferEarnCoinsProcessQueue from './ReferEarnCoinsProcessQueue';
import ReferEarnPayoutProcessQueueLog from 'App/Models/ReferEarnPayoutProcessQueueLog.ts';

export type ReferEarnPayoutProcessQueueOptions = {
  referEarnRowId: number;
};

class ReferEarnPayoutProcessQueue extends BaseKafkaQueue<{ recordId: number }> {
  protected async storeError({ recordId }: { recordId: number }, error: string): Promise<void> {
    const log = await ReferEarnPayoutProcessQueueLog.find(recordId);
    if (!log) {
      return;
    }

    const retryCount = (log.retryCount || 0) + 1;
    await ReferEarnPayoutProcessQueueLog.validateUpdate(log.id, {
      retryCount,
      error: true,
      errorAt: DateTime.now(),
      errorDetails: error,
      processed: retryCount >= REFER_EARN_MAX_RETRY_COUNT,
      processedAt: retryCount >= REFER_EARN_MAX_RETRY_COUNT ? DateTime.now() : undefined,
    });
  }

  public async send(options: ReferEarnPayoutProcessQueueOptions): Promise<void> {
    const log = await ReferEarnPayoutProcessQueueLog.validateCreate({
      referEarnRowId: options.referEarnRowId,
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

  public async retry({ recordId }: { recordId: number }): Promise<void> {
    try {
      await this.add({ recordId });
    } catch (error) {
      await this.storeError({ recordId }, Utils.collectionToString(error.messages || error.message || error));
    }
  }

  public async process({ recordId }: { recordId: number }): Promise<boolean> {
    const startTime = Date.now();
    const log = await ReferEarnPayoutProcessQueueLog.find(recordId);
    if (!log) {
      return false;
    }

    try {
      if (log.processed) {
        return true;
      }

      const transaction = await ReferEarnRewardRow.findOneBy({ id: log.referEarnRowId });
      if (!transaction) {
        throw new Error('Referral reward transaction not found');
      }

      if (transaction.paymentStatus !== ReferEarnPaymentStatusEnum.SUCCESS) {
        await ReferEarnRewardRow.validateUpdate(transaction.id, {
          remarks: 'Payment not successful, skipping payout processing',
        });
        await ReferEarnPayoutProcessQueueLog.validateUpdate(log.id, {
          processed: true,
          remark: 'Payment not successful, skipping payout processing',
        });
        return true;
      }

      const referralTransaction = await ReferralRewardTransaction.find(transaction.referralTransactionId);
      if (!referralTransaction) {
        throw new Error('Referral transaction not found');
      }
      if (referralTransaction.status === ReferEarnTransactionStatusEnum.SUCCESS) {
        await ReferEarnPayoutProcessQueueLog.validateUpdate(log.id, {
          processed: true,
          processedAt: DateTime.now(),
          referralRewardTransactionId: referralTransaction.id,
          error: false,
          remark: 'Referral reward transaction already marked as success, skipping payout processing',
        });
        return true;
      }

      if (!referralTransaction.novioCoinProcessed) {
        const customerId =
          referralTransaction.recipientType === ReferEarnRecipientEnum.REFEREE
            ? referralTransaction.refereeId
            : referralTransaction.referrerId;

        await ReferEarnCoinsProcessQueue.send({
          referralEarnTransactionId: referralTransaction.id,
          customerId,
        });
      }

      await Promise.all([
        ReferralRewardTransaction.validateUpdate(transaction.referralTransactionId, {
          status: ReferEarnTransactionStatusEnum.SUCCESS,
          amountProcessed: true,
          utr: transaction.utr,
          disbursedDate: DateTime.local().toISO() as string,
        }),
        ReferEarnRewardRow.validateUpdate(transaction.id, {
          success: true,
          error: false,
          remarks: 'Successfully completed',
        }),
      ]);

      await MonitoringService.logMetric({
        code: 'REFER_EARN_PAYOUT_QUEUE' as MonitoringCode,
        status: 'success',
        responseTime: Date.now() - startTime,
        payload: { recordId: log.id, referralRewardTransactionId: transaction.id },
      });

      return true;
    } catch (error) {
      await ReferEarnRewardRow.validateUpdate(log.referEarnRowId, {
        remarks: 'Unsuccessful',
      });

      await MonitoringService.logMetric({
        code: 'REFER_EARN_PAYOUT_QUEUE' as MonitoringCode,
        status: 'error',
        responseTime: Date.now() - startTime,
        payload: { recordId: log.id },
        error: { message: Utils.collectionToString(error.messages || error.message || error) },
      });

      await this.storeError({ recordId: log.id }, Utils.collectionToString(error.messages || error.message || error));
      return false;
    }
  }
}

export default new ReferEarnPayoutProcessQueue();
