import RewardsTransactionReprocessQueueLog from 'App/Models/RewardsTransactionReprocessQueueLog';
import { BaseKafkaQueue } from './BaseKafkaQueue';
import { DateTime } from 'luxon';
import { PaymentTransactionStatusEnum } from 'Contracts/enums/Customer';
import { RewardsTransactionStatusEnum } from 'Contracts/enums/Rewards';
import VoucherMaster from 'App/Models/VoucherMaster';
// RewardsAssignmentQueue/RewardsAssignmentQueueLog only used by the
// commented-out block below now — both migrated to novio-reward-service.
// import RewardsAssignmentQueue from './RewardsAssignmentQueue';
import RewardsService from 'App/Services/RewardsService';
import RewardServiceVoucherClient from 'App/Services/RewardServiceVoucherClient';
import PaymentTransaction from 'App/Models/PaymentTransaction';
import PaymentGateway from 'App/Services/PaymentGateway';
import RewardServiceBurnClient from 'App/Services/RewardServiceBurnClient';
import { ModelAttributes } from '@ioc:Adonis/Lucid/Orm';
import PaymentRequestResponseLog from 'App/Models/PaymentRequestResponseLog';
import { AirpayStepEnum } from 'App/Libraries/Airpay/contracts';
// import RewardsAssignmentQueueLog from 'App/Models/RewardsAssignmentQueueLog';
import { VoucherPartnerEnum } from 'Contracts/enums/Vouchers';
import MonitoringService from 'App/Services/MonitoringService';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import Utils from 'App/Utils/Utils';
import Customer from 'App/Models/Customer';

type RewardsTransactionReprocessPayloadType = { rewardsTransactionReprocessLogId: number };

type RewardsTransactionReprocessOptionsType = {
  customerId: number;
  voucherId: string;
  transactionId: number;
  meta?: {
    paymentTransactionStatus: PaymentTransactionStatusEnum;
    rewardTransactionStatus: RewardsTransactionStatusEnum;
    isPaymentAmountRefunded: boolean;
    isRewardCoinsRefunded: boolean;
    orderId: string;
    voucherMaster: ModelAttributes<VoucherMaster> | undefined;
  };
};

class RewardsTransactionReprocessQueue extends BaseKafkaQueue<RewardsTransactionReprocessPayloadType> {
  private readonly refundEligibleRewardStatuses = [
    RewardsTransactionStatusEnum.FAILED,
    RewardsTransactionStatusEnum.IN_PROGRESS,
    RewardsTransactionStatusEnum.REFUND_INITIATED,
  ];

  private readonly failedPaymentStatuses = [
    PaymentTransactionStatusEnum.CANCEL,
    PaymentTransactionStatusEnum.CANCELLED,
    PaymentTransactionStatusEnum.FAILED,
    PaymentTransactionStatusEnum.BOUNCED,
    PaymentTransactionStatusEnum.DROPPED,
    PaymentTransactionStatusEnum.INCOMPLETE,
    PaymentTransactionStatusEnum.NO_RECORDS,
    PaymentTransactionStatusEnum.OTHER,
  ];

  private readonly failedRewardStatuses = [
    RewardsTransactionStatusEnum.FAILED,
    RewardsTransactionStatusEnum.IN_PROGRESS,
  ];

  protected async storeError(
    { rewardsTransactionReprocessLogId }: RewardsTransactionReprocessPayloadType,
    error: Record<string, unknown>,
  ): Promise<void> {
    await RewardsTransactionReprocessQueueLog.validateUpdate(rewardsTransactionReprocessLogId, {
      error: true,
      errorAt: DateTime.local(),
      errorDetails: { error: error?.message ?? Utils.collectionToString(error) },
    });
  }

  public async send(options: RewardsTransactionReprocessOptionsType): Promise<void> {
    const response = await RewardsTransactionReprocessQueueLog.validateCreate(options);
    try {
      await this.add({ rewardsTransactionReprocessLogId: response.id });
    } catch (error) {
      await this.storeError({ rewardsTransactionReprocessLogId: response.id }, error);
    }
  }

  public async process({ rewardsTransactionReprocessLogId }: RewardsTransactionReprocessPayloadType): Promise<boolean> {
    const rewardTransactionResponse = await RewardsTransactionReprocessQueueLog.findOneBy({
      id: rewardsTransactionReprocessLogId,
    });

    if (!rewardTransactionResponse) {
      return false;
    }

    if (rewardTransactionResponse.processed) {
      return true;
    }

    try {
      const { customerId, voucherId, transactionId, meta } = rewardTransactionResponse;

      if (!meta) {
        throw new Error('Missing meta in rewardTransactionResponse');
      }

      const { paymentTransactionStatus, rewardTransactionStatus } = meta;

      if (!paymentTransactionStatus || !rewardTransactionStatus) {
        throw new Error('Missing paymentTransactionStatus or rewardTransactionStatus in meta');
      }

      switch (true) {
        case paymentTransactionStatus === PaymentTransactionStatusEnum.SUCCESS &&
          rewardTransactionStatus === RewardsTransactionStatusEnum.IN_PROGRESS &&
          !!meta?.voucherMaster?.partner:
          await this.voucherReAssignment({ customerId, voucherId, transactionId }, meta.voucherMaster?.partner);
          break;

        case this.failedPaymentStatuses.includes(paymentTransactionStatus) &&
          this.failedRewardStatuses.includes(rewardTransactionStatus): {
          // Coin-ledger status has migrated to novio-reward-service.
          const paymentTransactionForCancel = await PaymentTransaction.findOneBy({ id: transactionId });
          if (paymentTransactionForCancel?.rewardServiceTransactionId) {
            await RewardServiceBurnClient.cancel(paymentTransactionForCancel.rewardServiceTransactionId, true);
          }
          break;
        }

        case paymentTransactionStatus === PaymentTransactionStatusEnum.REFUND_INITIATED &&
          rewardTransactionStatus === RewardsTransactionStatusEnum.REFUND_INITIATED:
          await this.refundInitiate({ customerId, transactionId, voucherId });
          break;

        case paymentTransactionStatus === PaymentTransactionStatusEnum.SUCCESS &&
          rewardTransactionStatus === RewardsTransactionStatusEnum.REFUND_INITIATED:
          await RewardsService.initiateRewardsTransactionRefund({ customerId, transactionId });
          break;

        case paymentTransactionStatus === PaymentTransactionStatusEnum.REFUND &&
          this.refundEligibleRewardStatuses.includes(rewardTransactionStatus): {
          const paymentTransactionForRefund = await PaymentTransaction.findOneBy({ id: transactionId });
          if (paymentTransactionForRefund?.rewardServiceTransactionId) {
            await RewardServiceBurnClient.refund(paymentTransactionForRefund.rewardServiceTransactionId);
          }
          break;
        }

        default:
          throw new Error(`Transaction didn't match re-process criteria.`);
      }

      Object.assign(rewardTransactionResponse, {
        processed: true,
        processedAt: DateTime.local(),
        error: false,
      });
      await rewardTransactionResponse.save();
      return true;
    } catch (error) {
      await this.storeError({ rewardsTransactionReprocessLogId: rewardTransactionResponse.id }, error);
      return false;
    }
  }

  private async voucherReAssignment(
    { customerId, voucherId, transactionId }: RewardsTransactionReprocessOptionsType,
    voucherPartner?: VoucherPartnerEnum,
  ): Promise<void> {
    try {
      const paymentTransaction = await PaymentTransaction.findOneBy({ id: transactionId });
      if (!paymentTransaction) {
        throw new Error('Payment transaction not found');
      }
      if (
        DateTime.now()
          .toUTC()
          .diff(paymentTransaction?.createdAt, 'minutes').minutes >= 90
      ) {
        await RewardsService.initiateRewardsTransactionRefund({ customerId, transactionId });
      } else {
        // The queue-log table and the assignment worker both live in
        // novio-reward-service now — this used to check/create the log row
        // locally, then call RewardsAssignmentQueue.retry()/send() in-process.
        // /*
        // const rewardAssignmentQueueLog = await RewardsAssignmentQueueLog.findOneBy({ transactionId });
        // if (rewardAssignmentQueueLog) {
        //   await RewardsAssignmentQueue.retry({ rewardsAssignmentQueueLogId: rewardAssignmentQueueLog.id });
        // } else {
        //   const rewardAssignmentQueue = await RewardsAssignmentQueueLog.validateCreate({
        //     customerId,
        //     voucherId,
        //     transactionId,
        //     voucherPartner,
        //     retryCount: 0,
        //     assignmentStatus: RewardsAssignmentStatusEnum.IN_PROGRESS,
        //   });
        //   await RewardsAssignmentQueue.send({ rewardsAssignmentQueueLogId: rewardAssignmentQueue.id });
        // }
        // */
        const customer = await Customer.query().where({ id: customerId }).preload('mobile').first();
        await RewardServiceVoucherClient.retryOrCreateAssignment({
          customerId,
          voucherId,
          transactionId,
          voucherPartner: voucherPartner as VoucherPartnerEnum,
          rewardTransactionId: paymentTransaction.rewardServiceTransactionId ?? null,
          customerName: customer?.fullName ?? null,
          mobileNumber: customer?.mobile?.mobile ? String(customer.mobile.mobile) : null,
        });
      }
    } catch (error) {
      MonitoringService.logMetric({
        code: MonitoringCode.REWARD_ASSIGNMENT_QUEUE,
        status: 'error',
        error: {
          messages: error?.message ?? Utils.collectionToString(error as Record<string, unknown>),
        },
        payload: {
          transactionId,
          voucherId,
        },
      });
    }
  }

  private async refundInitiate({ customerId, transactionId }: RewardsTransactionReprocessOptionsType): Promise<void> {
    const paymentRequestResponse = await PaymentRequestResponseLog.query()
      .where({
        transactionId: transactionId,
        customerId,
        step: AirpayStepEnum.INITIATE_REFUND,
      })
      .orderBy(PaymentRequestResponseLog.queryColumn('createdAt'), 'desc')
      .first();

    if (paymentRequestResponse && !paymentRequestResponse?.response?.error) {
      throw new Error('Refund already initiated for this transaction');
    }
    const paymentTransaction = await PaymentTransaction.findOneBy({ id: transactionId });
    if (paymentTransaction) {
      await PaymentGateway.initiateTransactionRefund(customerId, paymentTransaction);
    }
  }
}

export default new RewardsTransactionReprocessQueue();
