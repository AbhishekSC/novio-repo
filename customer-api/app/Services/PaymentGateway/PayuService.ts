import Env from '@ioc:Adonis/Core/Env';
import Database from '@ioc:Adonis/Lucid/Database';
import Event from '@ioc:Adonis/Core/Event';
import Utils from 'App/Utils/Utils';
import UnProcessableException from 'App/Exceptions/UnProcessableException';
import PaymentTransaction, { PaymentTransactionMetaType } from 'App/Models/PaymentTransaction';
// BookingTransaction import retired — only used by the now-commented-out local-lookup block above.
// import BookingTransaction, { BookingTransactionStatusEnum } from 'App/Models/BookingTransaction';
import { PaymentTransactionStatusEnum, PaymentChannel } from 'Contracts/enums/Customer';
import { AirpayTransactionProductTypeEnum } from 'Contracts/enums/Airpay';
import { PaymentGatewayEnum } from 'Contracts/enums/OnArrival';
import { InitiateAirpayDataType } from 'Contracts/types/Airpay';
import {
  PayUTransactionStatusEnum,
  PayUUnmappedStatusEnum,
  PayUPaymentModeEnum,
  PayUPaymentModeToChannelMapping,
} from 'Contracts/enums/PayU';
import crypto from 'crypto';
import { DateTime } from 'luxon';
import RewardServiceBurnClient from '../RewardServiceBurnClient';
import RewardPaymentRefundConfirmedProducer from 'App/Kafka/Producers/RewardPaymentRefundConfirmedProducer';
import RewardsService from '../RewardsService';
import KafkaOutboxService from '../KafkaOutboxService';
import NovioScoreTransactionService from '../NovioScoreTransactionService';
import PaymentCallbackService from '../OnArrival/PaymentCallbackService';
import { BookingPaymentCallbackEventTypeEnum } from 'App/Kafka/Producers/RewardServiceBookingPaymentCallbackProducer';
import PayuApiService from 'App/Libraries/Payu';
import { PayuStepEnum } from 'App/Libraries/Payu/contracts';
import PaymentRequestResponseLog from 'App/Models/PaymentRequestResponseLog';
import {
  InitiatePayUTransactionResponseType,
  PayUWebhookPayloadType,
  PayURefundWebhookPayloadType,
  PayUDisputeWebhookPayloadType,
} from 'Contracts/types/PayU';
import BookingRefundService from '../OnArrival/BookingRefundService';
import MonitoringService from '../MonitoringService';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import { VerifyPaymentResponseDataType } from '../../Libraries/Payu/VerifyPayment';
import { CheckRefundStatusTransactionDetailType } from '../../Libraries/Payu/CheckRefundStatus';

export type PayuGenerateHashResponse = {
  hash_name: string;
  hash_value: string;
};

class PayuService {
  private getCallbackUrl(): string {
    return Utils.isProduction() ? 'https://api.novio.in/payu/callback' : `${Env.get('DEV_URL')}/payu/callback`;
  }

  public get payuSalt(): string {
    return Env.get('PAYU_SALT');
  }

  public get payuKey(): string {
    return Env.get('PAYU_KEY');
  }

  private async generateOrderId(): Promise<string> {
    const orderId = Utils.uniqueString();
    const existingTransaction = await PaymentTransaction.findOneBy({ orderId });

    if (existingTransaction) {
      return this.generateOrderId();
    }

    return orderId;
  }

  private generatePayuHash(hashString: string): string {
    return crypto.createHash('sha512').update(`${hashString}${this.payuSalt}`).digest('hex');
  }

  private getTransactionAmount(transactionData: InitiateAirpayDataType): string {
    const { productType, voucher, novioScorePlan, bookingTransaction } = transactionData;

    const amountMap: Partial<Record<AirpayTransactionProductTypeEnum, string | undefined>> = {
      [AirpayTransactionProductTypeEnum.REWARD]: voucher?.amount?.toString(),
      [AirpayTransactionProductTypeEnum.NOVIO_SCORE]: novioScorePlan?.discountedRate?.toString(),
      [AirpayTransactionProductTypeEnum.FLIGHT_BOOKING]: bookingTransaction?.amount?.toFixed(2),
    };

    const amount = amountMap[productType];
    if (!amount) {
      throw new UnProcessableException(`Unable to determine amount for product type: ${productType}`);
    }

    return amount;
  }

  private getProductInfo(transactionData: InitiateAirpayDataType): string {
    const { productType, voucher, novioScorePlan } = transactionData;

    const productInfoMap: Partial<Record<AirpayTransactionProductTypeEnum, string | undefined>> = {
      [AirpayTransactionProductTypeEnum.REWARD]: voucher?.title,
      [AirpayTransactionProductTypeEnum.NOVIO_SCORE]: novioScorePlan?.type,
      [AirpayTransactionProductTypeEnum.FLIGHT_BOOKING]: 'Flight Booking',
    };

    return productInfoMap[productType] ?? productType;
  }

  public async initiateTransaction(
    transactionData: InitiateAirpayDataType,
  ): Promise<InitiatePayUTransactionResponseType> {
    const { customer } = transactionData;

    await customer.load('mobile');
    if (!customer.mobile) {
      throw new UnProcessableException('Customer mobile not found');
    }

    const amount = this.getTransactionAmount(transactionData);
    const productinfo = this.getProductInfo(transactionData);
    const payuCallbackUrl = this.getCallbackUrl();
    const orderId = await this.generateOrderId();

    const initiateTransactionData: InitiatePayUTransactionResponseType = {
      key: this.payuKey,
      transactionId: orderId,
      amount,
      productinfo,
      firstname: customer.firstName ?? 'dummyFirstName',
      email: 'dummyemail@credilio.in',
      phone: String(customer.mobile.mobile),
      environment: Utils.isProduction() ? '0' : '1',
      userCredential: `${this.payuKey}:${customer.mobile.mobile}`,
      ios_surl: payuCallbackUrl,
      ios_furl: payuCallbackUrl,
      android_surl: payuCallbackUrl,
      android_furl: payuCallbackUrl,
    };

    await PaymentTransaction.validateCreate({
      customerId: customer.id,
      voucherId: transactionData?.voucher?.id,
      novioScorePlanId: transactionData?.novioScorePlan?.id,
      bookingTransactionId: transactionData?.bookingTransaction?.id,
      orderId,
      productType: transactionData.productType,
      transactionStatus: PaymentTransactionStatusEnum.PENDING,
      isRefunded: false,
      wasSuccess: false,
      paymentGateway: PaymentGatewayEnum.PAYU,
      amount: Number(amount),
      meta: {
        voucher: transactionData?.voucher,
        novioScorePlan: transactionData?.novioScorePlan,
        bookingTransaction: transactionData?.bookingTransaction,
        initiateTransactionData,
      },
    });

    return initiateTransactionData;
  }

  public generateHash(hashString: string, hashName: string): PayuGenerateHashResponse {
    return {
      hash_name: hashName,
      hash_value: this.generatePayuHash(hashString),
    };
  }

  public async handlePayuWebhook(webhookPayload: Record<string, unknown>): Promise<void> {
    try {
      Event.emit('payu:transaction_callback', { payuCallbackResponse: webhookPayload });
    } catch (error) {}
  }

  public verifyWebhookHash(params: PayUWebhookPayloadType): boolean {
    const { status, txnid, amount, productinfo, firstname, email, hash } = params;

    const udf1 = params.udf1 ?? '';
    const udf2 = params.udf2 ?? '';
    const udf3 = params.udf3 ?? '';
    const udf4 = params.udf4 ?? '';
    const udf5 = params.udf5 ?? '';

    const additionalCharges = params.additionalCharges ?? params.additional_charges;

    const reverseHashString = additionalCharges
      ? `${additionalCharges}|${this.payuSalt}|${status}||||||${udf5}|${udf4}|${udf3}|${udf2}|${udf1}|${email}|${firstname}|${productinfo}|${amount}|${txnid}|${this.payuKey}`
      : `${this.payuSalt}|${status}||||||${udf5}|${udf4}|${udf3}|${udf2}|${udf1}|${email}|${firstname}|${productinfo}|${amount}|${txnid}|${this.payuKey}`;

    const generatedHash = crypto.createHash('sha512').update(reverseHashString).digest('hex').toLowerCase();

    return generatedHash === hash.toLowerCase();
  }

  public async handlePayuCallbackResponse(payload: PayUWebhookPayloadType): Promise<string> {
    if (!this.verifyWebhookHash(payload)) {
      throw new UnProcessableException('Invalid webhook hash verification failed');
    }

    const orderId = payload.txnid;
    if (!orderId) {
      throw new UnProcessableException('txnid missing from PayU callback payload');
    }

    const paymentTransaction = await PaymentTransaction.query().where({ orderId }).first();
    if (!paymentTransaction) {
      throw new UnProcessableException('Payment transaction not found');
    }

    const step = PayuStepEnum.PAYU_CALLBACK_RESPONSE;
    await PaymentRequestResponseLog.validateCreate({
      customerId: paymentTransaction.customerId,
      step,
      transactionId: paymentTransaction.id,
      paymentGateway: PaymentGatewayEnum.PAYU,
      response: payload,
    });

    MonitoringService.logMetric({
      code: MonitoringCode.PAYU_CALLBACK_RESPONSE,
      status: 'success',
      payload: {
        customerId: paymentTransaction.customerId,
        transactionId: paymentTransaction.id,
        merchantTransactionId: paymentTransaction.orderId,
        callbackResponse: payload,
      },
    });

    const isSuccess = payload.status === PayUTransactionStatusEnum.SUCCESS;
    const key = isSuccess ? 'onSuccess' : 'onFailure';
    const fn = isSuccess ? 'PayU.onSuccess' : 'PayU.onFailure';

    return `<script type="text/javascript">
        if (window.webkit != undefined && typeof window.webkit.messageHandlers.observe.postMessage == "function")
          { window.webkit.messageHandlers.observe.postMessage({'${key}':JSON.stringify({"response":""})}); }
        else { ${fn}('') }
      </script>`;
  }

  public getTransactionStatus(
    status: PayUTransactionStatusEnum,
    unmappedstatus?: PayUUnmappedStatusEnum,
  ): PaymentTransactionStatusEnum {
    if (status === PayUTransactionStatusEnum.SUCCESS) {
      return PaymentTransactionStatusEnum.SUCCESS;
    }

    if (status === PayUTransactionStatusEnum.FAILURE) {
      if (unmappedstatus === PayUUnmappedStatusEnum.USER_CANCELLED) {
        return PaymentTransactionStatusEnum.CANCEL;
      }
      if (unmappedstatus === PayUUnmappedStatusEnum.AUTO_REFUND) {
        return PaymentTransactionStatusEnum.REFUND;
      }
      return PaymentTransactionStatusEnum.FAILED;
    }

    if (status === PayUTransactionStatusEnum.PENDING) {
      return PaymentTransactionStatusEnum.PENDING;
    }

    return PaymentTransactionStatusEnum.TRANSACTION_IN_PROCESS;
  }

  public canUpdateStatus(
    currentStatus: PaymentTransactionStatusEnum,
    newStatus?: PaymentTransactionStatusEnum,
  ): boolean {
    return (
      [PaymentTransactionStatusEnum.PENDING, PaymentTransactionStatusEnum.TRANSACTION_IN_PROCESS].includes(
        currentStatus,
      ) ||
      (currentStatus === PaymentTransactionStatusEnum.REFUND_INITIATED &&
        (!newStatus || newStatus === PaymentTransactionStatusEnum.REFUND))
    );
  }

  public async fetchPayuOrderConfirmation(
    paymentTransaction: PaymentTransaction,
  ): Promise<{ response?: Partial<VerifyPaymentResponseDataType>; isSuccessful: boolean }> {
    const { response: verifyPaymentResponse, isSuccessful } = await PayuApiService.verifyPayment(paymentTransaction);

    if (isSuccessful && verifyPaymentResponse) {
      const updatedMeta = Object.assign({}, paymentTransaction.meta, {
        payuVerifyPaymentResponse: verifyPaymentResponse,
      });
      await PaymentTransaction.updateOneBy({ id: paymentTransaction.id }, { meta: updatedMeta });

      // RRN now carried via dispatchFlightBookingCallback's Kafka payload
      // (see handleFlightBookingStatusUpdate) instead of being written to
      // this local, orphaned-for-post-migration-bookings BookingTransaction row.

      await this.handlePayuBookingStatusUpdate({
        transactionId: paymentTransaction.id,
        response: verifyPaymentResponse,
        isCallback: false,
      });
    }

    MonitoringService.logMetric({
      code: MonitoringCode.ON_ARRIVAL_PAYU_ORDER_CONFIRMATION,
      status: 'success',
      payload: {
        transactionId: paymentTransaction.id,
        orderId: paymentTransaction.orderId,
        customerId: paymentTransaction.customerId,
      },
      response: {
        isSuccessful,
        hasResponse: !!verifyPaymentResponse,
      },
    });

    return { response: verifyPaymentResponse, isSuccessful };
  }

  public async checkPayuStatus(paymentTransaction: PaymentTransaction): Promise<void> {
    if (!this.canUpdateStatus(paymentTransaction.transactionStatus)) {
      return;
    }

    const {
      response: verifyPaymentResponse,
      isSuccessful,
      isRequestFailed,
    } = await PayuApiService.verifyPayment(paymentTransaction);

    if (isRequestFailed && !isSuccessful) {
      return;
    }

    if (isSuccessful && verifyPaymentResponse) {
      if (paymentTransaction.productType === AirpayTransactionProductTypeEnum.FLIGHT_BOOKING) {
        await this.handlePayuBookingStatusUpdate({
          transactionId: paymentTransaction.id,
          response: verifyPaymentResponse,
          isCallback: false,
        });
      } else {
        await this.handlePayuStatusUpdate({
          transactionId: paymentTransaction.id,
          response: verifyPaymentResponse,
          isCallback: false,
        });
      }
    } else {
      await paymentTransaction.refresh();
      await this.markPaymentTransactionCancelled(paymentTransaction);
    }
  }

  public async handlePayuStatusUpdate({
    transactionId,
    response,
    isCallback,
  }: {
    transactionId: number;
    response: Partial<VerifyPaymentResponseDataType> | PayUWebhookPayloadType;
    isCallback: boolean;
  }): Promise<void> {
    const paymentTransaction = await PaymentTransaction.find(transactionId);

    if (!paymentTransaction) {
      return;
    }

    if (paymentTransaction.isRefunded) {
      return;
    }

    let status: PaymentTransactionStatusEnum;
    let modeOfPayment: PaymentChannel | undefined;

    if (isCallback) {
      // Direct webhook callback — payload is PayUWebhookPayloadType
      const callbackPayload = response as PayUWebhookPayloadType;
      status = this.getTransactionStatus(
        callbackPayload.status as PayUTransactionStatusEnum,
        callbackPayload.unmappedstatus as PayUUnmappedStatusEnum,
      );
      modeOfPayment = callbackPayload.mode
        ? (PayUPaymentModeToChannelMapping[callbackPayload.mode as PayUPaymentModeEnum] as PaymentChannel | undefined)
        : undefined;
    } else {
      // Verify payment response — extract from transactionDetails
      const verifyResponse = response as Partial<VerifyPaymentResponseDataType>;
      const transactionDetail = verifyResponse?.transactionDetails?.[paymentTransaction.orderId];
      if (!transactionDetail) {
        return;
      }
      status = this.getTransactionStatus(
        transactionDetail.status as PayUTransactionStatusEnum,
        transactionDetail.unmappedstatus as PayUUnmappedStatusEnum,
      );
      modeOfPayment = transactionDetail.mode
        ? (PayUPaymentModeToChannelMapping[transactionDetail.mode as PayUPaymentModeEnum] as PaymentChannel | undefined)
        : undefined;
    }

    const isRewardsTransaction = paymentTransaction?.productType === AirpayTransactionProductTypeEnum.REWARD;

    let isRefundSuccess = paymentTransaction.meta?.isRefundSuccess;
    let refundSuccessDate;
    let wasSuccess = false;

    if (status === PaymentTransactionStatusEnum.SUCCESS) {
      wasSuccess = true;
    }

    if (status === PaymentTransactionStatusEnum.REFUND) {
      if (isRewardsTransaction && paymentTransaction.rewardServiceTransactionId) {
        const refundSuccessDetails = await RewardServiceBurnClient.updateRefundStatusToSuccess(
          paymentTransaction.rewardServiceTransactionId,
        );
        refundSuccessDate = refundSuccessDetails?.refundSuccessDate;
        isRefundSuccess = true;

        // PayU confirmed this refund — same notification Airpay's refund path
        // sends (RewardPaymentRefundConfirmedProducer), previously missing
        // here entirely. Reward-service decides internally, from its own
        // CustomerReward state, whether this means transitioning an ASSIGNED
        // voucher to REFUND_INITIATED or treating it as a cancel.
        await RewardPaymentRefundConfirmedProducer.send({
          rewardsTransactionId: paymentTransaction.rewardServiceTransactionId,
        });
      }
    }

    await paymentTransaction.refresh();

    if (!this.canUpdateStatus(paymentTransaction.transactionStatus, status)) {
      return;
    }

    const responseData = isCallback ? { payuCallbackResponse: response } : { payuVerifyPaymentResponse: response };

    const paymentTransactionMeta = Object.assign({}, paymentTransaction.meta, {
      ...responseData,
      isRefundSuccess,
      refundSuccessDate,
    });

    // Status update + the voucher-assignment outbox row are written in ONE
    // transaction, so a Kafka publish failure right after this commits can
    // never lose the event — see KafkaOutboxService for the full rationale.
    // This replaced a bare, unprotected producer.send() call that used to
    // fire from RewardsService.handleVoucherAssignmentAndPaymentStatusEvent
    // (confirmed dual-write gap: webhook retries skip re-sending once
    // transactionStatus is already SUCCESS, per canUpdateStatus above).
    const isRewardAssignmentTrigger =
      status === PaymentTransactionStatusEnum.SUCCESS &&
      paymentTransaction.productType === AirpayTransactionProductTypeEnum.REWARD;

    const trx = await Database.transaction();
    let outboxEvent: Awaited<ReturnType<typeof KafkaOutboxService.enqueueVoucherAssignmentTrigger>> | null = null;
    try {
      const validatedValues = await PaymentTransaction.validateForUpdate({
        id: paymentTransaction.id,
        transactionStatus: status,
        isRefunded: isRefundSuccess,
        wasSuccess,
        meta: paymentTransactionMeta,
        modeOfPayment: modeOfPayment as PaymentChannel | undefined,
      });
      paymentTransaction.merge(validatedValues);
      await paymentTransaction.useTransaction(trx).save();

      if (isRewardAssignmentTrigger) {
        outboxEvent = await RewardsService.enqueueVoucherAssignmentOutbox(trx, paymentTransaction);
      }

      await trx.commit();
    } catch (error) {
      await trx.rollback();
      throw error;
    }

    if (outboxEvent) {
      await KafkaOutboxService.tryPublish(outboxEvent);
    }

    await paymentTransaction.refresh();

    // For failed/cancelled statuses, initiate refund and cancel related transactions
    if (
      ![
        PaymentTransactionStatusEnum.SUCCESS,
        PaymentTransactionStatusEnum.TRANSACTION_IN_PROCESS,
        PaymentTransactionStatusEnum.PENDING,
        PaymentTransactionStatusEnum.REFUND,
        PaymentTransactionStatusEnum.REFUND_INITIATED,
        PaymentTransactionStatusEnum.CANCEL,
      ].includes(status)
    ) {
      await PayuApiService.initiateTransactionRefund(paymentTransaction);

      if (paymentTransaction.productType === AirpayTransactionProductTypeEnum.REWARD) {
        if (paymentTransaction.rewardServiceTransactionId) {
          await RewardServiceBurnClient.cancel(paymentTransaction.rewardServiceTransactionId);
        }
      } else if (paymentTransaction.productType === AirpayTransactionProductTypeEnum.NOVIO_SCORE) {
        await NovioScoreTransactionService.cancelNovioScoreTransaction(paymentTransaction.id);
      }
    }

    // Handle product-type-specific logic
    if (paymentTransaction.productType === AirpayTransactionProductTypeEnum.REWARD) {
      await RewardsService.handleVoucherAssignmentAndPaymentStatusEvent({
        paymentTransaction,
        status,
        payuResponse: response,
      });
    } else if (paymentTransaction.productType === AirpayTransactionProductTypeEnum.NOVIO_SCORE) {
      await NovioScoreTransactionService.handleNovioScorePlanAssignmentAndPaymentStatusEvent({
        paymentTransaction,
        status,
      });
    }
  }

  public async handlePayuBookingStatusUpdate({
    transactionId,
    response,
    isCallback,
  }: {
    transactionId: number;
    response: Partial<VerifyPaymentResponseDataType> | PayUWebhookPayloadType;
    isCallback: boolean;
  }): Promise<void> {
    const paymentTransaction = await PaymentTransaction.find(transactionId);

    if (!paymentTransaction) {
      return;
    }

    if (paymentTransaction.productType !== AirpayTransactionProductTypeEnum.FLIGHT_BOOKING) {
      return;
    }

    let status: PaymentTransactionStatusEnum;
    let modeOfPayment: PaymentChannel | undefined;
    let payuStatus: string | undefined;
    let unmappedStatus: string | undefined;

    if (isCallback) {
      const callbackPayload = response as PayUWebhookPayloadType;
      status = this.getTransactionStatus(
        callbackPayload.status as PayUTransactionStatusEnum,
        callbackPayload.unmappedstatus as PayUUnmappedStatusEnum,
      );
      modeOfPayment = callbackPayload.mode
        ? (PayUPaymentModeToChannelMapping[callbackPayload.mode as PayUPaymentModeEnum] as PaymentChannel | undefined)
        : undefined;
      payuStatus = callbackPayload.status;
      unmappedStatus = callbackPayload.unmappedstatus;
    } else {
      const verifyResponse = response as Partial<VerifyPaymentResponseDataType>;
      const transactionDetail = verifyResponse?.transactionDetails?.[paymentTransaction.orderId];
      if (!transactionDetail) {
        return;
      }
      status = this.getTransactionStatus(
        transactionDetail.status as PayUTransactionStatusEnum,
        transactionDetail.unmappedstatus as PayUUnmappedStatusEnum,
      );
      modeOfPayment = transactionDetail.mode
        ? (PayUPaymentModeToChannelMapping[transactionDetail.mode as PayUPaymentModeEnum] as PaymentChannel | undefined)
        : undefined;
      payuStatus = transactionDetail.status;
      unmappedStatus = transactionDetail.unmappedstatus;
    }

    if (!this.canUpdateStatus(paymentTransaction.transactionStatus, status)) {
      return;
    }

    const isRefundSuccess = paymentTransaction.meta?.isRefundSuccess;
    let refundSuccessDate;
    const wasSuccess = status === PaymentTransactionStatusEnum.SUCCESS;

    if (status === PaymentTransactionStatusEnum.REFUND) {
      await BookingRefundService.handleFlightBookingRefundWebhook(paymentTransaction.id, response);
      refundSuccessDate = DateTime.now().toSQL() as string;
    }

    const responseData = isCallback ? { payuCallbackResponse: response } : { payuVerifyPaymentResponse: response };

    const paymentTransactionMeta = Object.assign({}, paymentTransaction.meta, {
      ...responseData,
      isRefundSuccess,
      refundSuccessDate,
    });

    await PaymentTransaction.updateOneBy(
      { id: paymentTransaction.id },
      {
        transactionStatus: status,
        isRefunded: isRefundSuccess,
        wasSuccess,
        meta: paymentTransactionMeta,
        modeOfPayment: modeOfPayment as PaymentChannel | undefined,
      },
    );

    await paymentTransaction.refresh();

    if (
      ![
        PaymentTransactionStatusEnum.SUCCESS,
        PaymentTransactionStatusEnum.TRANSACTION_IN_PROCESS,
        PaymentTransactionStatusEnum.PENDING,
        PaymentTransactionStatusEnum.REFUND,
        PaymentTransactionStatusEnum.REFUND_INITIATED,
        PaymentTransactionStatusEnum.CANCEL,
      ].includes(status)
    ) {
      await PayuApiService.initiateTransactionRefund(paymentTransaction);

      // Retired: same redundant/broken local-lookup gate as AirpayService's
      // equivalent block — see its comment for the full reasoning.
      // const bookingTransaction = await BookingTransaction.query().where('transactionId', paymentTransaction.id).first();
      // if (bookingTransaction) {
      //   const rewardsTransactionId = bookingTransaction.rewardsTransactionId;
      //   if (rewardsTransactionId && bookingTransaction.transactionStatus === BookingTransactionStatusEnum.INITIATED) {
      //     try {
      //       await RewardServiceBurnClient.cancel(rewardsTransactionId);
      //     } catch (error) {
      //       console.error(`Failed to release HOLD coins for booking ${bookingTransaction.id}:`, error);
      //     }
      //   }
      // }
    }

    await this.handleFlightBookingStatusUpdate({
      paymentTransaction,
      status,
      response: response as Partial<VerifyPaymentResponseDataType>,
    });

    MonitoringService.logMetric({
      code: MonitoringCode.ON_ARRIVAL_PAYU_BOOKING_STATUS_UPDATE,
      status: 'success',
      payload: {
        transactionId: paymentTransaction.id,
        customerId: paymentTransaction.customerId,
      },
      response: {
        status,
        wasSuccess,
        payuStatus,
        unmappedStatus,
      },
    });
  }

  private async handleFlightBookingStatusUpdate({
    paymentTransaction,
    status,
    response,
  }: {
    paymentTransaction: PaymentTransaction;
    status: PaymentTransactionStatusEnum;
    response: Partial<VerifyPaymentResponseDataType>;
  }): Promise<void> {
    const rrn = response?.transactionDetails?.[paymentTransaction.orderId]?.bankRefNum?.trim() || undefined;

    // Handle payment status
    if (status === PaymentTransactionStatusEnum.SUCCESS) {
      await PaymentCallbackService.dispatchFlightBookingCallback(
        paymentTransaction,
        BookingPaymentCallbackEventTypeEnum.PAYMENT_SUCCESS,
        undefined,
        rrn,
      );
    } else if (
      [
        PaymentTransactionStatusEnum.FAILED,
        PaymentTransactionStatusEnum.CANCEL,
        PaymentTransactionStatusEnum.CANCELLED,
      ].includes(status)
    ) {
      const failureReason = response?.msg || 'Payment failed';
      await PaymentCallbackService.dispatchFlightBookingCallback(
        paymentTransaction,
        BookingPaymentCallbackEventTypeEnum.PAYMENT_FAILURE,
        failureReason as string,
        rrn,
      );
    }
    // Other statuses (REFUND, TRANSACTION_IN_PROCESS, PENDING) are handled separately or don't require action
  }

  public async markPaymentTransactionCancelled(paymentTransaction: PaymentTransaction): Promise<void> {
    const redirectedDateDiffInSeconds = DateTime.now().diff(
      DateTime.fromJSDate(new Date(paymentTransaction.meta?.redirectedDate?.toString() as string)),
      'seconds',
    ).seconds;

    const createdAtDiffInMinutes = DateTime.now().diff(paymentTransaction.createdAt, 'minutes').minutes;

    const markTransactionCanceled =
      [PaymentTransactionStatusEnum.PENDING, PaymentTransactionStatusEnum.TRANSACTION_IN_PROCESS].includes(
        paymentTransaction.transactionStatus,
      ) && (paymentTransaction.meta?.redirectedDate ? redirectedDateDiffInSeconds >= 45 : createdAtDiffInMinutes >= 15);

    if (markTransactionCanceled) {
      const paymentTransactionMeta = Object.assign({}, paymentTransaction.meta, {
        cancelledDate: DateTime.now(),
        remark:
          'Webhook not received. PayU verify payment returned unsuccessful, transaction has been marked as cancelled.',
      });

      await PaymentTransaction.updateOneBy(
        { id: paymentTransaction.id },
        {
          transactionStatus: PaymentTransactionStatusEnum.CANCELLED,
          meta: paymentTransactionMeta,
        },
      );

      await PayuApiService.initiateTransactionRefund(paymentTransaction);
      if (paymentTransaction.productType === AirpayTransactionProductTypeEnum.REWARD) {
        if (paymentTransaction.rewardServiceTransactionId) {
          await RewardServiceBurnClient.cancel(paymentTransaction.rewardServiceTransactionId);
        }
      } else if (paymentTransaction.productType === AirpayTransactionProductTypeEnum.FLIGHT_BOOKING) {
        await PaymentCallbackService.dispatchFlightBookingCallback(
          paymentTransaction,
          BookingPaymentCallbackEventTypeEnum.PAYMENT_TIMEOUT,
        );
      }

      if (paymentTransaction.productType === AirpayTransactionProductTypeEnum.NOVIO_SCORE) {
        await NovioScoreTransactionService.cancelNovioScoreTransaction(paymentTransaction.id);
      }

      if (paymentTransaction.productType === AirpayTransactionProductTypeEnum.REWARD) {
        await paymentTransaction.refresh();
        await RewardsService.handleVoucherAssignmentAndPaymentStatusEvent({
          paymentTransaction,
          status: PaymentTransactionStatusEnum.CANCELLED,
        });
      }
    }
  }

  public async verifyRefundWebhook(
    paymentTransaction: PaymentTransaction,
    payload: PayURefundWebhookPayloadType,
  ): Promise<{
    isValid: boolean;
    reason?: string;
    payuRefundStatusResponse?: CheckRefundStatusTransactionDetailType | undefined;
  }> {
    const webhookToken = payload.token?.toString();
    const webhookRequestId = payload.request_id?.toString();

    if (!webhookToken && !webhookRequestId) {
      return { isValid: false, reason: 'Refund webhook missing token and request_id' };
    }

    const payuTransactionId = this.getPayuTransactionId(paymentTransaction);

    if (payload.merchantTxnId?.toString() !== paymentTransaction.orderId) {
      return { isValid: false, reason: 'Refund webhook merchantTxnId does not match transaction orderId' };
    }

    if (payload.mihpayid?.toString() !== payuTransactionId) {
      return { isValid: false, reason: 'Refund webhook mihpayid does not match PayU transaction id' };
    }

    return this.verifyRefundInitiateLog(paymentTransaction, webhookToken, webhookRequestId, payuTransactionId);
  }

  private getPayuTransactionId(paymentTransaction: PaymentTransaction): string | undefined {
    return (
      paymentTransaction?.meta?.payuVerifyPaymentResponse?.transactionDetails?.[
        paymentTransaction.orderId
      ]?.mihpayid?.toString() || paymentTransaction.meta?.payuCallbackResponse?.mihpayid?.toString()
    );
  }

  private async findSuccessfulRefundInitiateLog(
    paymentTransaction: PaymentTransaction,
    webhookToken: string | undefined,
    webhookRequestId: string | undefined,
    payuTransactionId?: string,
  ): Promise<PaymentRequestResponseLog | null> {
    const responseColumn = PaymentRequestResponseLog.queryColumn('response');
    const requestColumn = PaymentRequestResponseLog.queryColumn('request');

    let query = PaymentRequestResponseLog.query()
      .where(PaymentRequestResponseLog.queryColumn('transactionId'), paymentTransaction.id)
      .andWhere(PaymentRequestResponseLog.queryColumn('step'), PayuStepEnum.INITIATE_REFUND)
      .andWhere(PaymentRequestResponseLog.queryColumn('paymentGateway'), PaymentGatewayEnum.PAYU)
      .whereNull(PaymentRequestResponseLog.queryColumn('errorDetails'))
      .whereRaw(`(${responseColumn}->>'status')::int = ?`, [1])
      .whereRaw(`(${responseColumn}->>'errorCode')::int = ?`, [102]);

    if (payuTransactionId) {
      query = query.whereRaw(`${requestColumn}->>'var1' = ?`, [payuTransactionId]);
    }

    if (webhookToken) {
      query = query.whereRaw(`${requestColumn}->>'var2' = ?`, [webhookToken]);
    }

    if (webhookRequestId) {
      query = query.whereRaw(`(${responseColumn}->>'requestId' = ?)`, [webhookRequestId]);
    }

    return query.orderBy(PaymentRequestResponseLog.queryColumn('createdAt'), 'desc').first();
  }

  private async verifyRefundInitiateLog(
    paymentTransaction: PaymentTransaction,
    webhookToken: string | undefined,
    webhookRequestId: string | undefined,
    payuTransactionId?: string,
  ): Promise<{
    isValid: boolean;
    reason?: string;
    payuRefundStatusResponse?: CheckRefundStatusTransactionDetailType | undefined;
  }> {
    const refundInitiateLog = await this.findSuccessfulRefundInitiateLog(
      paymentTransaction,
      webhookToken,
      webhookRequestId,
      payuTransactionId,
    );

    if (!refundInitiateLog) {
      return {
        isValid: false,
        reason: 'No successfully initiated PayU refund found matching webhook token, request_id and mihpayid',
      };
    }

    const storedRequestId = refundInitiateLog.response?.requestId?.toString();
    return this.verifyRefundStatusWithPayu(paymentTransaction, storedRequestId);
  }

  private async verifyRefundStatusWithPayu(
    paymentTransaction: PaymentTransaction,
    requestId?: string,
  ): Promise<{
    isValid: boolean;
    reason?: string;
    payuRefundStatusResponse?: CheckRefundStatusTransactionDetailType | undefined;
  }> {
    if (!requestId) {
      return { isValid: false, reason: 'PayU refund request_id missing from initiation logs' };
    }

    const { isSuccessful, response } = await PayuApiService.checkRefundStatus(paymentTransaction, requestId);
    if (!isSuccessful || !response) {
      return {
        isValid: false,
        reason: 'PayU refund status API verification failed',
      };
    }

    const transactionDetails = response.transactionDetails?.[requestId];
    const refundStatusPayload = typeof transactionDetails === 'string' ? undefined : transactionDetails?.[requestId];
    const status = refundStatusPayload?.status?.toLowerCase();
    if (!status || !['success', 'queued', 'in progress', 'requested'].includes(status)) {
      return {
        isValid: false,
        reason: `PayU refund status API returned non-success status: ${refundStatusPayload?.status ?? 'unknown'}`,
      };
    }

    return { isValid: true, payuRefundStatusResponse: refundStatusPayload };
  }

  /**
   * Handles PayU refund webhook — called when PayU confirms a refund we initiated.
   */
  public async handleRefundWebhook(
    paymentTransaction: PaymentTransaction,
    payload?: CheckRefundStatusTransactionDetailType | undefined,
    refundWebhookPayload?: PayURefundWebhookPayloadType | undefined,
  ): Promise<void> {
    const isRefundSuccess = payload?.status?.toLowerCase() === 'success';

    if (!isRefundSuccess) {
      MonitoringService.logMetric({
        code: MonitoringCode.ON_ARRIVAL_REFUND_WEBHOOK,
        status: 'error',
        payload: {
          transactionId: paymentTransaction.id,
          orderId: paymentTransaction.orderId,
          customerId: paymentTransaction.customerId,
        },
        response: refundWebhookPayload,
      });
      return;
    }

    const meta: PaymentTransactionMetaType = Object.assign({}, paymentTransaction.meta, {
      payuCallbackResponse: refundWebhookPayload,
      payuCheckRefundStatusResponse: payload,
      isRefundSuccess: true,
      refundSuccessDate: DateTime.now(),
    });

    await PaymentTransaction.updateOneBy(
      { id: paymentTransaction.id },
      {
        transactionStatus: PaymentTransactionStatusEnum.REFUND,
        isRefunded: true,
        meta,
      },
    );

    await paymentTransaction.refresh();

    if (paymentTransaction.productType === AirpayTransactionProductTypeEnum.REWARD) {
      if (paymentTransaction.rewardServiceTransactionId) {
        await RewardServiceBurnClient.updateRefundStatusToSuccess(paymentTransaction.rewardServiceTransactionId);
      }
    } else if (paymentTransaction.productType === AirpayTransactionProductTypeEnum.NOVIO_SCORE) {
      await NovioScoreTransactionService.cancelNovioScoreTransaction(paymentTransaction.id);
    } else if (paymentTransaction.productType === AirpayTransactionProductTypeEnum.FLIGHT_BOOKING) {
      await BookingRefundService.handleFlightBookingRefundWebhook(paymentTransaction.id, payload);
    }

    MonitoringService.logMetric({
      code: MonitoringCode.ON_ARRIVAL_REFUND_WEBHOOK,
      status: 'success',
      payload: {
        transactionId: paymentTransaction.id,
        orderId: paymentTransaction.orderId,
        customerId: paymentTransaction.customerId,
      },
      response: refundWebhookPayload,
    });
  }

  /**
   * Handles PayU chargeback webhook — called when a chargeback is raised against a transaction.
   */
  public async handleChargebackWebhook(
    paymentTransaction: PaymentTransaction,
    payload: PayUDisputeWebhookPayloadType,
  ): Promise<void> {
    const meta: PaymentTransactionMetaType = Object.assign({}, paymentTransaction.meta, {
      chargebackResponse: payload,
      chargebackDate: DateTime.now(),
    });

    await PaymentTransaction.updateOneBy(
      { id: paymentTransaction.id },
      {
        transactionStatus: PaymentTransactionStatusEnum.REFUND,
        isRefunded: true,
        meta,
      },
    );

    await paymentTransaction.refresh();

    if (paymentTransaction.productType === AirpayTransactionProductTypeEnum.REWARD) {
      if (paymentTransaction.rewardServiceTransactionId) {
        await RewardServiceBurnClient.cancel(paymentTransaction.rewardServiceTransactionId);
      }
    } else if (paymentTransaction.productType === AirpayTransactionProductTypeEnum.NOVIO_SCORE) {
      await NovioScoreTransactionService.cancelNovioScoreTransaction(paymentTransaction.id);
    } else if (paymentTransaction.productType === AirpayTransactionProductTypeEnum.FLIGHT_BOOKING) {
      await this.handleFlightBookingFailure(paymentTransaction, { error_Message: 'Chargeback received from PayU' });
    }

    MonitoringService.logMetric({
      code: MonitoringCode.ON_ARRIVAL_CHARGEBACK_WEBHOOK,
      status: 'success',
      payload: {
        transactionId: paymentTransaction.id,
        orderId: paymentTransaction.orderId,
        customerId: paymentTransaction.customerId,
      },
      response: payload,
    });
  }

  private async handleFlightBookingFailure(
    paymentTransaction: PaymentTransaction,
    payload: Partial<PayUWebhookPayloadType>,
  ): Promise<void> {
    // Hold-release on failure now happens inside reward-service's own
    // handlePaymentFailure (whether dispatched locally or via Kafka below) —
    // no separate local RewardServiceBurnClient.cancel() call needed anymore.
    const failureReason = payload.error_Message || payload.field9 || 'Payment failed';
    await PaymentCallbackService.dispatchFlightBookingCallback(
      paymentTransaction,
      BookingPaymentCallbackEventTypeEnum.PAYMENT_FAILURE,
      failureReason,
    );
  }
}

export default new PayuService();
