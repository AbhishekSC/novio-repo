import PaymentTransactionSyncProducer from 'App/Kafka/Producers/PaymentTransactionSyncProducer';
import { afterSave } from '@ioc:Adonis/Lucid/Orm';
import {
  BelongsTo,
  HasMany,
  HasOne,
  ModelAttributes,
  belongsTo,
  column,
  computed,
  hasMany,
  hasOne,
} from '@ioc:Adonis/Lucid/Orm';

import BaseNumberIdModel from './BaseNumberIdModel';
import {
  AirpayTransactionCallbackApiResponseType,
  InitiateAirpayTransactionResponseType,
} from 'Contracts/types/Airpay';
import { ValuePackType } from 'Contracts/types/ValuePack';
import { PaymentChannel, PaymentTransactionStatusEnum } from 'Contracts/enums/Customer';
import Customer from './Customer';
import CustomerValuePack from './CustomerValuePack';
import CustomerThriweUserMapping from './CustomerThriweUserMapping';
import { DateTime } from 'luxon';
import VoucherMaster from './VoucherMaster';
import { AirpayTransactionProductTypeEnum } from 'Contracts/enums/Airpay';
import CustomerReward from './CustomerReward';
import { OrderConfirmationResponseDataType } from 'App/Libraries/Airpay/OrderConfirmation';
import CustomerNovioScorePlan from './CustomerNovioScorePlan';
import NovioScorePlan from './NovioScorePlan';
import BookingTransaction from './BookingTransaction';
import { PaymentGatewayEnum } from 'Contracts/enums/OnArrival';
import {
  InitiatePayUTransactionResponseType,
  PayUWebhookPayloadType,
  PayURefundWebhookPayloadType,
} from 'Contracts/types/PayU';
import { VerifyPaymentResponseDataType } from 'App/Libraries/Payu/VerifyPayment';
import { CheckRefundStatusResponseDataType } from 'App/Libraries/Payu/CheckRefundStatus';

export type PaymentTransactionMetaType = Partial<{
  valuePack: ValuePackType;
  bookingTransaction: {
    id: number;
    amount: number;
  };
  initiateTransactionData: InitiateAirpayTransactionResponseType | InitiatePayUTransactionResponseType;
  payuCallbackResponse: PayUWebhookPayloadType | PayURefundWebhookPayloadType;
  payuVerifyPaymentResponse: VerifyPaymentResponseDataType;
  payuCheckRefundStatusResponse: CheckRefundStatusResponseDataType;
  chargebackDate: DateTime;
  transactionCallbackResponse: AirpayTransactionCallbackApiResponseType;
  transactionStatusUpdateResponse: OrderConfirmationResponseDataType;
  isRefundSuccess?: boolean;
  redirectedDate?: DateTime;
  refundInitiationDate: DateTime;
  refundSuccessDate: DateTime;
  remark?: string;
  cancelledDate?: DateTime;
  voucher?: ModelAttributes<VoucherMaster>;
  novioScorePlan?: ModelAttributes<NovioScorePlan>;
}>;

export default class PaymentTransaction extends BaseNumberIdModel {
  public static table = 'tbl_payment_transactions';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public customerId: number;

  @column()
  public valuePackId: string;

  @column()
  public voucherId: string;

  @column()
  public novioScorePlanId: string;

  @column()
  public bookingTransactionId: number;

  // Cross-service reference to novio-reward-service's RewardsTransaction.id,
  // returned by the initiate call — replaces what used to be a local
  // RewardsTransaction row referencing this PaymentTransaction the other way.
  @column()
  public rewardServiceTransactionId: number | null;

  @column()
  public orderId: string;

  @column()
  public transactionStatus: PaymentTransactionStatusEnum;

  @column()
  public amount: number;

  @column()
  public productType: AirpayTransactionProductTypeEnum;

  @column()
  public modeOfPayment: PaymentChannel;

  @column()
  public isRefunded: boolean;

  @column()
  public wasSuccess: boolean;

  @column()
  public paymentGateway: PaymentGatewayEnum;

  @column()
  public meta: PaymentTransactionMetaType;

  @belongsTo(() => Customer)
  public customer: BelongsTo<typeof Customer>;

  @hasOne(() => CustomerValuePack, { foreignKey: 'orderId', localKey: 'orderId' })
  public customerValuePack: HasOne<typeof CustomerValuePack>;

  @hasMany(() => CustomerThriweUserMapping, { foreignKey: 'customerId', localKey: 'customerId' })
  public thriweUsers: HasMany<typeof CustomerThriweUserMapping>;

  @belongsTo(() => CustomerReward)
  public customerReward: BelongsTo<typeof CustomerReward>;

  @hasOne(() => CustomerNovioScorePlan, { foreignKey: 'transactionId' })
  public customerNovioScorePlan: HasOne<typeof CustomerNovioScorePlan>;

  @hasOne(() => BookingTransaction, { foreignKey: 'transactionId' })
  public bookingTransaction: HasOne<typeof BookingTransaction>;

  @computed()
  public get wasSuccessBefore(): boolean {
    return this.transactionStatus !== PaymentTransactionStatusEnum.SUCCESS && !!this.wasSuccess;
  }

  @afterSave()
  public static async syncToCache(paymentTransaction: PaymentTransaction) {
    // FLIGHT_BOOKING added alongside REWARD for the OnArrival migration —
    // reward-service's BookingTransaction.paymentTransaction relation (RRN
    // resolution, refund-gateway lookup) depends on this same cache table.
    if (
      ![AirpayTransactionProductTypeEnum.REWARD, AirpayTransactionProductTypeEnum.FLIGHT_BOOKING].includes(
        paymentTransaction.productType,
      )
    ) {
      return;
    }

    const payload = {
      transactionId: paymentTransaction.id,
      customerId: paymentTransaction.customerId,
      orderId: paymentTransaction.orderId,
      brandName: paymentTransaction.meta?.voucher?.brandName || null,
      denomination: Number(paymentTransaction.meta?.voucher?.denomination) ?? null,
      amount: paymentTransaction.amount,
      productType: paymentTransaction.productType,
      transactionStatus: paymentTransaction.transactionStatus,
      modeOfPayment: paymentTransaction.modeOfPayment,
      paymentGateway: paymentTransaction.paymentGateway,
      isRefunded: paymentTransaction.isRefunded,
      meta: paymentTransaction.meta,
      transactionDate: paymentTransaction.createdAt?.toISO() || new Date().toISOString(),
    };

    // Fire and forget so we don't block gateway webhooks.
    // Durability: if all retries exhaust, the producer throws and we log here.
    // The reconciliation cron (cache:reconcile-payment-transactions) sweeps
    // all recent PaymentTransaction rows by updatedAt and re-publishes them,
    // so any missed sync is healed within its configured window (default 24h).
    PaymentTransactionSyncProducer.sendWithRetry(payload).catch((err) => {
      console.error(
        `[REWARD_CACHE_SYNC_FAILED] txnId=${paymentTransaction.id} ` +
        `customerId=${paymentTransaction.customerId} — will be healed by reconciliation cron.`,
        err,
      );
    });
  }

}
