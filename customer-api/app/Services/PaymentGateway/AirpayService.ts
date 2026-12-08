import Config from '@ioc:Adonis/Core/Config';
import Database from '@ioc:Adonis/Lucid/Database';
import Event from '@ioc:Adonis/Core/Event';
import crypto from 'crypto';
import Utils from 'App/Utils/Utils';
import {
  AirpayTransactionCallbackApiResponseType,
  AirpayInitiateTransactionDataType,
  InitiateAirpayTransactionResponseType,
  InitiateAirpayDataType,
} from 'Contracts/types/Airpay';
import { DateTime } from 'luxon';
import UnProcessableException from 'App/Exceptions/UnProcessableException';
import { AirpayApiConfig } from 'App/Libraries/Airpay/contracts';
import {
  AirpayCurrencyEnum,
  AirpayIsoCurrencyEnum,
  AirpayTransactionPaymentStatusEnum,
  AirpayTransactionProductTypeEnum,
  AirpayTransactionStatusEnum,
  AirpayTransactionTypeEnum,
} from 'Contracts/enums/Airpay';
import PaymentTransaction, { PaymentTransactionMetaType } from 'App/Models/PaymentTransaction';
import { PaymentChannel, PaymentTransactionStatusEnum } from 'Contracts/enums/Customer';
import { PaymentGatewayEnum } from 'Contracts/enums/OnArrival';
import { AirpayProductTransactionStatusMapping } from 'Contracts/constants/ValuePack';
import { OrderConfirmationResponseDataType } from 'App/Libraries/Airpay/OrderConfirmation';
import AirpayApiService from '../../Libraries/Airpay';
import CustomerValuePack from 'App/Models/CustomerValuePack';
import RewardServiceBurnClient from '../RewardServiceBurnClient';
import RewardPaymentRefundConfirmedProducer from 'App/Kafka/Producers/RewardPaymentRefundConfirmedProducer';
// CustomerReward/RewardsStatusEnum no longer used here — the refund
// cancel-vs-mark-refund-initiated decision moved to reward-service (see
// initiateRewardsRefundAndUpdatePaymentTransaction below).
// import { RewardsStatusEnum } from 'Contracts/enums/Vouchers';
// import CustomerReward from 'App/Models/CustomerReward';
import RewardsService from '../RewardsService';
import KafkaOutboxService from '../KafkaOutboxService';
import NovioScoreTransactionService from '../NovioScoreTransactionService';
import BookingRefundService from '../OnArrival/BookingRefundService';
import PaymentCallbackService from '../OnArrival/PaymentCallbackService';
import { BookingPaymentCallbackEventTypeEnum } from 'App/Kafka/Producers/RewardServiceBookingPaymentCallbackProducer';
// BookingTransaction import retired — only used by the now-commented-out local-lookup block above.
// import BookingTransaction, { BookingTransactionStatusEnum } from 'App/Models/BookingTransaction';
import MonitoringService from '../MonitoringService';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';

class AirpayService {
  private getAirpayCredilioUrls(): { protoDomain: string; successUrl: string; failureUrl: string } {
    return Utils.isProduction()
      ? {
          protoDomain: 'https://api.novio.in/airpay/callback',
          successUrl: 'https://api.novio.in/airpay/callback',
          failureUrl: 'https://api.novio.in/airpay/callback',
        }
      : {
          protoDomain: 'https://airpay-dev-api.novio.co.in/airpay/callback',
          successUrl: 'https://airpay-dev-api.novio.co.in/airpay/callback',
          failureUrl: 'https://airpay-dev-api.novio.co.in/airpay/callback',
        };
  }

  public async initiateTransaction(
    transactionData: InitiateAirpayDataType,
    skipPaymentTransactionCreation = false,
    orderId?: string,
  ): Promise<InitiateAirpayTransactionResponseType> {
    const airpayConfig = Config.get('airpay') as AirpayApiConfig;
    const customer = transactionData.customer;

    await customer.load('mobile');
    if (!customer.mobile) {
      throw new UnProcessableException('Customer mobile not found');
    }

    const amount =
      transactionData.productType === AirpayTransactionProductTypeEnum.REWARD
        ? transactionData.voucher?.amount?.toString()
        : transactionData.productType === AirpayTransactionProductTypeEnum.VALUE_PACK
        ? transactionData.valuePack?.buyForAmount?.toFixed(2)
        : transactionData.productType === AirpayTransactionProductTypeEnum.NOVIO_SCORE
        ? transactionData.novioScorePlan?.discountedRate?.toString()
        : transactionData.productType === AirpayTransactionProductTypeEnum.FLIGHT_BOOKING
        ? transactionData.bookingTransaction?.amount?.toFixed(2)
        : undefined;

    if (!amount) {
      throw new UnProcessableException(`Unable to determine amount for product type ${transactionData.productType}`);
    }

    const customerData: AirpayInitiateTransactionDataType = {
      buyerEmail: 'dummyemail@credilio.in',
      buyerPhone: String(customer.mobile.mobile),
      buyerFirstName: customer.firstName ?? 'dummyFirstName',
      buyerLastName: customer.lastName ?? 'dummyLastName',
      buyerAddress: '',
      buyerCity: '',
      buyerState: '',
      buyerCountry: 'India',
      buyerPinCode: customer.pincode ? String(customer.pincode) : '400001',
      amount,
      orderid: orderId ?? (await this.genrateOrderId()),
      currency: AirpayCurrencyEnum.INR,
      isocurrency: AirpayIsoCurrencyEnum.INR,
    };

    const airpayUserData = airpayConfig.username + ':|:' + airpayConfig.password;

    const privateKey = crypto
      .createHash('sha256')
      .update(airpayConfig.secret + '@' + airpayUserData)
      .digest('hex');

    const keySha256 = crypto
      .createHash('sha256')
      .update(airpayConfig.username + '~:~' + airpayConfig.password)
      .digest('hex');

    const siindexvar = ''; // required for subscription data
    const allData = `${customerData.buyerEmail}${customerData.buyerFirstName}${customerData.buyerLastName}${
      customerData.buyerAddress
    }${customerData.buyerCity}${customerData.buyerState}${customerData.buyerCountry}${customerData.amount}${
      customerData.orderid
    }${siindexvar}${DateTime.now().toFormat('yyyy-MM-dd')}`;

    const checksum = crypto
      .createHash('sha256')
      .update(keySha256 + '@' + allData)
      .digest('hex');

    const { protoDomain, successUrl, failureUrl } = this.getAirpayCredilioUrls();

    const initiateTransactionData = {
      merchantId: airpayConfig.merchantId,
      data: customerData,
      privateKey,
      checksum,
      protoDomain,
      successUrl,
      failureUrl,
    };

    if (skipPaymentTransactionCreation) {
      return initiateTransactionData;
    }

    await PaymentTransaction.validateCreate({
      customerId: customer.id,
      valuePackId: transactionData?.valuePack?.id,
      voucherId: transactionData?.voucher?.id,
      novioScorePlanId: transactionData?.novioScorePlan?.id,
      bookingTransactionId: transactionData?.bookingTransaction?.id,
      orderId: customerData.orderid,
      productType: transactionData.productType,
      isRefunded: false,
      wasSuccess: false,
      transactionStatus: PaymentTransactionStatusEnum.PENDING,
      paymentGateway: PaymentGatewayEnum.AIRPAY,
      meta: {
        valuePack: transactionData?.valuePack,
        voucher: transactionData?.voucher,
        novioScorePlan: transactionData?.novioScorePlan,
        bookingTransaction: transactionData?.bookingTransaction,
        initiateTransactionData,
      },
      amount: Number(amount),
    });

    return initiateTransactionData;
  }

  private async genrateOrderId(): Promise<string> {
    const orderId: string = Utils.uniqueString();
    const existingTransaction = await PaymentTransaction.findOneBy({ orderId });
    if (existingTransaction) {
      return this.genrateOrderId();
    } else {
      return orderId;
    }
  }

  public async valuePackTransactionCallback(
    callbackResponse: Partial<AirpayTransactionCallbackApiResponseType>,
  ): Promise<void> {
    try {
      Event.emit('airpay:transaction_callback', { airpayCallbackResponse: callbackResponse });
    } catch (error) {}
  }

  public getValuePackDisplayTransactionStatus(
    transactionStatus?: AirpayTransactionStatusEnum,
    transactionPaymentStatus?: AirpayTransactionPaymentStatusEnum,
  ): string {
    let paymentStatus: string = transactionStatus ? AirpayProductTransactionStatusMapping[transactionStatus] : '';
    if (transactionPaymentStatus?.toLowerCase() === AirpayTransactionPaymentStatusEnum.REFUND.toLowerCase()) {
      paymentStatus = 'FAILED(REFUNDED)';
    } else if (this.isSuccessStatusAndOtherPaymentStatus(transactionStatus, transactionPaymentStatus)) {
      paymentStatus = 'FAILED(OTHER)';
    }

    return paymentStatus;
  }

  public getCustomerValuePackDisplayStatus(transactionStatus: PaymentTransactionStatusEnum): string {
    let status: string = transactionStatus;
    if (transactionStatus === PaymentTransactionStatusEnum.REFUND) {
      status = 'FAILED(REFUNDED)';
    } else if (transactionStatus === PaymentTransactionStatusEnum.OTHER) {
      status = 'FAILED(OTHER)';
    }

    return status;
  }

  public isSuccessStatusAndOtherPaymentStatus(
    transactionStatus?: AirpayTransactionStatusEnum,
    transactionPaymentStatus?: AirpayTransactionPaymentStatusEnum,
  ): boolean {
    return (
      transactionStatus === AirpayTransactionStatusEnum.Success &&
      !!transactionPaymentStatus &&
      ![
        AirpayTransactionPaymentStatusEnum.REFUND.toLowerCase(),
        AirpayTransactionPaymentStatusEnum.REFUNDED.toLowerCase(),
        AirpayTransactionPaymentStatusEnum.RISK.toLowerCase(),
        AirpayTransactionPaymentStatusEnum.SUCCESS.toLowerCase(),
      ].includes(transactionPaymentStatus.toLowerCase())
    );
  }

  public getCustomerValuePackPaymentStatus(transactionStatus: PaymentTransactionStatusEnum): string {
    let status: string = transactionStatus;
    if (transactionStatus === PaymentTransactionStatusEnum.PENDING) {
      status = 'NO RESPONSE';
    } else if (transactionStatus === PaymentTransactionStatusEnum.REFUND) {
      status = 'FAILED(REFUNDED)';
    } else if (transactionStatus === PaymentTransactionStatusEnum.OTHER) {
      status = 'FAILED(OTHER)';
    }
    return status;
  }

  public getTransactionStatus(
    transactionStatus: AirpayTransactionStatusEnum,
    transactionPaymentStatus: AirpayTransactionPaymentStatusEnum,
  ): PaymentTransactionStatusEnum {
    let status = AirpayProductTransactionStatusMapping[transactionStatus];
    if (
      transactionStatus === AirpayTransactionStatusEnum.Success &&
      [
        AirpayTransactionPaymentStatusEnum.REFUND.toLowerCase(),
        AirpayTransactionPaymentStatusEnum.REFUNDED.toLowerCase(),
      ].includes(transactionPaymentStatus.toLowerCase())
    ) {
      status = PaymentTransactionStatusEnum.REFUND;
    } else if (this.isSuccessStatusAndOtherPaymentStatus(transactionStatus, transactionPaymentStatus)) {
      status = PaymentTransactionStatusEnum.OTHER;
    }
    return status;
  }

  public async checkAirpayStatus(paymentTransaction: PaymentTransaction): Promise<void> {
    if (this.canUpdateAirpayStatus(paymentTransaction.transactionStatus)) {
      const { response: orderConfirmationResponse, isSuccessful } = await AirpayApiService.orderConfirmation(
        paymentTransaction.customerId,
        paymentTransaction,
      );

      if (isSuccessful && orderConfirmationResponse) {
        if (paymentTransaction.productType === AirpayTransactionProductTypeEnum.FLIGHT_BOOKING) {
          await this.handleAirpayBookingStatusUpdate({
            transactionId: paymentTransaction.id,
            response: orderConfirmationResponse,
            isCallback: false,
          });
        } else {
          await this.handleAirpayStatusUpdate({
            transactionId: paymentTransaction.id,
            response: orderConfirmationResponse,
            isCallback: false,
          });
        }
      } else {
        await paymentTransaction.refresh();
        await this.markPaymentTransactionCancelled(paymentTransaction);
      }
    }
  }

  public async fetchAirpayOrderConfirmation(
    paymentTransaction: PaymentTransaction,
  ): Promise<{ response?: Partial<OrderConfirmationResponseDataType>; isSuccessful: boolean }> {
    const { response: orderConfirmationResponse, isSuccessful } = await AirpayApiService.orderConfirmation(
      paymentTransaction.customerId,
      paymentTransaction,
    );

    if (isSuccessful && orderConfirmationResponse) {
      const updatedMeta = Object.assign({}, paymentTransaction.meta, {
        transactionStatusUpdateResponse: orderConfirmationResponse,
      });
      await PaymentTransaction.updateOneBy({ id: paymentTransaction.id }, { meta: updatedMeta });

      // RRN now carried via dispatchFlightBookingCallback's Kafka payload
      // (see handleFlightBookingStatusUpdate) instead of being written to
      // this local, orphaned-for-post-migration-bookings BookingTransaction row.

      await this.handleAirpayBookingStatusUpdate({
        transactionId: paymentTransaction.id,
        response: orderConfirmationResponse,
        isCallback: false,
      });
    }

    MonitoringService.logMetric({
      code: MonitoringCode.ON_ARRIVAL_AIRPAY_ORDER_CONFIRMATION,
      status: 'success',
      payload: {
        transactionId: paymentTransaction.id,
        orderId: paymentTransaction.orderId,
        customerId: paymentTransaction.customerId,
      },
      response: {
        isSuccessful,
        hasResponse: !!orderConfirmationResponse,
      },
    });

    return { response: orderConfirmationResponse, isSuccessful };
  }

  // Not to be used for flight bookings - separate flow for that
  public async handleAirpayStatusUpdate({
    transactionId,
    response,
    isCallback,
  }: {
    transactionId: number;
    response: Partial<OrderConfirmationResponseDataType | AirpayTransactionCallbackApiResponseType>;
    isCallback: boolean;
  }): Promise<void> {
    const paymentTransaction = await PaymentTransaction.find(transactionId);

    if (!paymentTransaction) {
      return;
    }
    const transactionStatus = response?.TRANSACTIONSTATUS as AirpayTransactionStatusEnum;
    const paymentStatus = response?.TRANSACTIONPAYMENTSTATUS as AirpayTransactionPaymentStatusEnum;
    const transactionType = response?.TRANSACTIONTYPE as AirpayTransactionTypeEnum;

    let status = this.getTransactionStatus(transactionStatus, paymentStatus);

    const isRewardsTransaction = paymentTransaction?.productType === AirpayTransactionProductTypeEnum.REWARD;

    if (paymentTransaction.isRefunded) {
      return;
    }
    const responseData = isCallback
      ? { transactionCallbackResponse: response }
      : { transactionStatusUpdateResponse: response };

    let isRefundSuccess = paymentTransaction.meta?.isRefundSuccess;
    let refundSuccessDate;
    let wasSuccess = false;
    let canTriggerEvent = false;

    const existingTransactionStatus = paymentTransaction.transactionStatus;
    const wasAlreadyFailed = [
      PaymentTransactionStatusEnum.FAILED,
      PaymentTransactionStatusEnum.CANCEL,
      PaymentTransactionStatusEnum.CANCELLED,
    ].includes(existingTransactionStatus);

    if (
      wasAlreadyFailed &&
      transactionStatus === AirpayTransactionStatusEnum.Success &&
      paymentTransaction.productType === AirpayTransactionProductTypeEnum.REWARD
    ) {
      await RewardsService.initiateRewardsTransactionRefund({
        customerId: paymentTransaction.customerId,
        transactionId,
        response: responseData,
        refundReason:
          'Delayed/duplicate gateway webhook reported Success after the transaction was already marked FAILED/CANCELLED',
      });
      return;
    } else if (
      wasAlreadyFailed &&
      transactionStatus === AirpayTransactionStatusEnum.Success &&
      paymentTransaction.productType === AirpayTransactionProductTypeEnum.NOVIO_SCORE
    ) {
      await NovioScoreTransactionService.initiateNovioScoreTransactionRefund({
        customerId: paymentTransaction.customerId,
        transactionId,
        response: responseData,
        refundReason:
          'Delayed/duplicate gateway webhook reported Success after the transaction was already marked FAILED',
      });
      return;
    } else if (this.isRiskOrSuccess(paymentStatus)) {
      if (
        AirpayTransactionPaymentStatusEnum.SUCCESS === paymentStatus.toUpperCase() &&
        transactionType === AirpayTransactionTypeEnum.REFUND
      ) {
        if (paymentTransaction.transactionStatus !== PaymentTransactionStatusEnum.REFUND_INITIATED) {
          await this.initiateRefundAndUpdatePaymentTransaction(paymentTransaction);
        }
        status = PaymentTransactionStatusEnum.REFUND;
      } else {
        status = PaymentTransactionStatusEnum.SUCCESS;
        wasSuccess = true;
        canTriggerEvent = true;
      }
    } else {
      if (
        transactionStatus === AirpayTransactionStatusEnum.Success &&
        ![
          AirpayTransactionPaymentStatusEnum.RISK.toLowerCase(),
          AirpayTransactionPaymentStatusEnum.SUCCESS.toLowerCase(),
        ].includes(paymentStatus.toLowerCase())
      ) {
        if (
          [
            AirpayTransactionPaymentStatusEnum.REFUND.toLowerCase(),
            AirpayTransactionPaymentStatusEnum.REFUNDED.toLowerCase(),
          ].includes(paymentStatus.toLowerCase())
        ) {
          if (paymentTransaction.transactionStatus !== PaymentTransactionStatusEnum.REFUND_INITIATED) {
            await this.initiateRefundAndUpdatePaymentTransaction(paymentTransaction);
          }
          status = PaymentTransactionStatusEnum.REFUND;
        } else {
          status = PaymentTransactionStatusEnum.FAILED;
        }
      } else if (transactionStatus === AirpayTransactionStatusEnum.Failed) {
        status = PaymentTransactionStatusEnum.FAILED;
      } else if (transactionStatus === AirpayTransactionStatusEnum.Cancel2) {
        status = PaymentTransactionStatusEnum.CANCEL;
      } else if (transactionStatus === AirpayTransactionStatusEnum['Transaction in Process']) {
        status = PaymentTransactionStatusEnum.TRANSACTION_IN_PROCESS;
      } else {
        status = PaymentTransactionStatusEnum.FAILED;
      }
    }

    await paymentTransaction.refresh();

    const canUpdateStatus = this.canUpdateAirpayStatus(paymentTransaction.transactionStatus, status);

    if (!canUpdateStatus) {
      return;
    }

    if (status === PaymentTransactionStatusEnum.REFUND) {
      let refundSuccessDetails;
      if (isRewardsTransaction && paymentTransaction.rewardServiceTransactionId) {
        refundSuccessDetails = await RewardServiceBurnClient.updateRefundStatusToSuccess(
          paymentTransaction.rewardServiceTransactionId,
        );
        refundSuccessDate = refundSuccessDetails?.refundSuccessDate;
        isRefundSuccess = true;
      }
    }

    const paymentTransactionMeta = Object.assign({}, paymentTransaction.meta, {
      ...responseData,
      isRefundSuccess,
      refundSuccessDate,
    });

    const paymentChannelMode = response?.CHMOD;
    const paymentChannel = (paymentChannelMode as keyof typeof PaymentChannel) ?? null;
    const modeOfPayment = PaymentChannel[paymentChannel] || null;

    // Status update + the voucher-assignment outbox row are written in ONE
    // transaction, so a Kafka publish failure right after this commits can
    // never lose the event — see KafkaOutboxService for the full rationale.
    // This replaced a bare, unprotected producer.send() call that used to
    // fire from RewardsService.handleVoucherAssignmentAndPaymentStatusEvent
    // (confirmed dual-write gap: webhook retries skip re-sending once
    // transactionStatus is already SUCCESS, per canUpdateAirpayStatus above).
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
        modeOfPayment,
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

    if (
      ![
        PaymentTransactionStatusEnum.SUCCESS,
        PaymentTransactionStatusEnum.TRANSACTION_IN_PROCESS,
        PaymentTransactionStatusEnum.PENDING,
        PaymentTransactionStatusEnum.REFUND,
        PaymentTransactionStatusEnum.REFUND_INITIATED,
      ].includes(status)
    ) {
      await AirpayApiService.initiateTransactionRefund(paymentTransaction.customerId, paymentTransaction);

      if (paymentTransaction.productType === AirpayTransactionProductTypeEnum.REWARD) {
        if (paymentTransaction.rewardServiceTransactionId) {
          await RewardServiceBurnClient.cancel(paymentTransaction.rewardServiceTransactionId);
        }
      } else if (paymentTransaction.productType === AirpayTransactionProductTypeEnum.NOVIO_SCORE) {
        await NovioScoreTransactionService.cancelNovioScoreTransaction(paymentTransaction.id);
      }
    }

    if (paymentTransaction.productType === AirpayTransactionProductTypeEnum.VALUE_PACK) {
      await this.handleAirpayValuePackStatusUpdate({
        txn: paymentTransaction,
        airpayOrderConfirmationResponse: response as OrderConfirmationResponseDataType,
        newTransactionStatus: status,
        isRefunded: isRefundSuccess ?? false,
        wasSuccess,
        canTriggerEvent,
        status,
        meta: paymentTransactionMeta,
      });
    } else if (paymentTransaction.productType === AirpayTransactionProductTypeEnum.REWARD) {
      await RewardsService.handleVoucherAssignmentAndPaymentStatusEvent({
        paymentTransaction,
        airpayResponse: response,
        status,
      });
    } else if (paymentTransaction.productType === AirpayTransactionProductTypeEnum.NOVIO_SCORE) {
      await NovioScoreTransactionService.handleNovioScorePlanAssignmentAndPaymentStatusEvent({
        paymentTransaction,
        airpayResponse: response,
        status,
      });
    }
  }

  public async handleAirpayBookingStatusUpdate({
    transactionId,
    response,
    isCallback,
  }: {
    transactionId: number;
    response: Partial<OrderConfirmationResponseDataType | AirpayTransactionCallbackApiResponseType>;
    isCallback: boolean;
  }): Promise<void> {
    const paymentTransaction = await PaymentTransaction.find(transactionId);

    if (!paymentTransaction) {
      return;
    }
    const transactionStatus = response?.TRANSACTIONSTATUS as AirpayTransactionStatusEnum;
    const paymentStatus = response?.TRANSACTIONPAYMENTSTATUS as AirpayTransactionPaymentStatusEnum;
    const transactionType = response?.TRANSACTIONTYPE as AirpayTransactionTypeEnum;

    let status = this.getTransactionStatus(transactionStatus, paymentStatus);

    const isFlightBookingTransaction =
      paymentTransaction?.productType === AirpayTransactionProductTypeEnum.FLIGHT_BOOKING;

    if (!isFlightBookingTransaction) {
      return;
    }

    const existingTransactionStatus = paymentTransaction.transactionStatus;
    const wasAlreadyFailed = [
      PaymentTransactionStatusEnum.FAILED,
      PaymentTransactionStatusEnum.CANCEL,
      PaymentTransactionStatusEnum.CANCELLED,
    ].includes(existingTransactionStatus);

    if (wasAlreadyFailed && transactionStatus === AirpayTransactionStatusEnum.Success) {
      await BookingRefundService.initiateFlightBookingTransactionRefund({
        customerId: paymentTransaction.customerId,
        transactionId: paymentTransaction.id,
        refundReason:
          'Delayed gateway webhook reported Success after the booking was already marked FAILED / CANCELLED',
      });
      return;
    }

    const isRefundSuccess = paymentTransaction.meta?.isRefundSuccess;
    let refundSuccessDate;
    let wasSuccess = false;

    if (this.isRiskOrSuccess(paymentStatus)) {
      if (
        AirpayTransactionPaymentStatusEnum.SUCCESS === paymentStatus.toUpperCase() &&
        transactionType === AirpayTransactionTypeEnum.REFUND
      ) {
        status = PaymentTransactionStatusEnum.REFUND;
      } else {
        status = PaymentTransactionStatusEnum.SUCCESS;
        wasSuccess = true;
      }
    } else {
      if (
        transactionStatus === AirpayTransactionStatusEnum.Success &&
        ![
          AirpayTransactionPaymentStatusEnum.RISK.toLowerCase(),
          AirpayTransactionPaymentStatusEnum.SUCCESS.toLowerCase(),
        ].includes(paymentStatus.toLowerCase())
      ) {
        if (
          [
            AirpayTransactionPaymentStatusEnum.REFUND.toLowerCase(),
            AirpayTransactionPaymentStatusEnum.REFUNDED.toLowerCase(),
          ].includes(paymentStatus.toLowerCase())
        ) {
          status = PaymentTransactionStatusEnum.REFUND;
        } else {
          status = PaymentTransactionStatusEnum.FAILED;
        }
      } else if (transactionStatus === AirpayTransactionStatusEnum.Failed) {
        status = PaymentTransactionStatusEnum.FAILED;
      } else if (transactionStatus === AirpayTransactionStatusEnum.Cancel2) {
        status = PaymentTransactionStatusEnum.CANCEL;
      } else if (transactionStatus === AirpayTransactionStatusEnum['Transaction in Process']) {
        status = PaymentTransactionStatusEnum.TRANSACTION_IN_PROCESS;
      } else {
        status = PaymentTransactionStatusEnum.FAILED;
      }
    }

    await paymentTransaction.refresh();

    if (!this.canUpdateAirpayStatus(paymentTransaction.transactionStatus, status)) {
      return;
    }

    if (status === PaymentTransactionStatusEnum.REFUND) {
      await BookingRefundService.handleFlightBookingRefundWebhook(paymentTransaction.id, response);
      refundSuccessDate = DateTime.now().toSQL() as string;
    }

    const responseData = isCallback
      ? { transactionCallbackResponse: response }
      : { transactionStatusUpdateResponse: response };

    const paymentTransactionMeta = Object.assign({}, paymentTransaction.meta, {
      ...responseData,
      isRefundSuccess,
      refundSuccessDate,
    });

    const paymentChannelMode = response?.CHMOD;
    const paymentChannel = (paymentChannelMode as keyof typeof PaymentChannel) ?? null;
    const modeOfPayment = PaymentChannel[paymentChannel] || null;
    await PaymentTransaction.updateOneBy(
      { id: paymentTransaction.id },
      {
        transactionStatus: status,
        isRefunded: isRefundSuccess,
        wasSuccess,
        meta: paymentTransactionMeta,
        modeOfPayment,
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
      ].includes(status)
    ) {
      await AirpayApiService.initiateTransactionRefund(paymentTransaction.customerId, paymentTransaction);

      // Retired: this block gated releasing the coin HOLD on a local
      // BookingTransaction lookup, which finds nothing for any booking
      // created after that table moved to reward-service — silently
      // skipping the RewardServiceBurnClient.cancel() call below for every
      // new-flow booking. Confirmed redundant anyway: handleFlightBookingStatusUpdate
      // (called right after this block, for this exact same status set)
      // already dispatches PAYMENT_FAILURE via Kafka, and reward-service's
      // own handlePaymentFailure already calls cancelRewardTransaction() to
      // release the hold — so this was duplicate work for legacy bookings
      // and silently-skipped work for new ones.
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
      response,
    });

    MonitoringService.logMetric({
      code: MonitoringCode.ON_ARRIVAL_AIRPAY_BOOKING_STATUS_UPDATE,
      status: 'success',
      payload: {
        transactionId: paymentTransaction.id,
        customerId: paymentTransaction.customerId,
        isCallback,
      },
      response: {
        status,
        wasSuccess,
        transactionStatus,
        paymentStatus,
      },
    });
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
      ) && (paymentTransaction.meta?.redirectedDate ? redirectedDateDiffInSeconds >= 45 : createdAtDiffInMinutes >= 30);

    if (markTransactionCanceled) {
      const paymentTransactionMeta = Object.assign({}, paymentTransaction.meta, {
        cancelledDate: DateTime.now(),
        remark:
          'Webhook not received. Airpay order confirmation status returned as Canceled, transaction has been marked as cancelled.',
      });

      await PaymentTransaction.updateOneBy(
        { id: paymentTransaction.id },
        {
          transactionStatus: PaymentTransactionStatusEnum.CANCELLED,
          meta: paymentTransactionMeta,
        },
      );

      await AirpayApiService.initiateTransactionRefund(paymentTransaction.customerId, paymentTransaction);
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

  private isRiskOrSuccess(status?: string): boolean {
    return [AirpayTransactionPaymentStatusEnum.SUCCESS, AirpayTransactionPaymentStatusEnum.RISK].includes(
      (status || '').toUpperCase() as AirpayTransactionPaymentStatusEnum,
    );
  }

  private async handleAirpayValuePackStatusUpdate({
    txn,
    airpayOrderConfirmationResponse,
    newTransactionStatus,
    isRefunded,
    wasSuccess,
    canTriggerEvent,
    status,
    meta,
    remark,
  }: {
    txn: PaymentTransaction;
    airpayOrderConfirmationResponse: Partial<OrderConfirmationResponseDataType>;
    newTransactionStatus: PaymentTransactionStatusEnum;
    isRefunded: boolean;
    wasSuccess: boolean;
    canTriggerEvent: boolean;
    status: PaymentTransactionStatusEnum;
    meta: PaymentTransactionMetaType;
    remark?: string;
  }): Promise<void> {
    let customerValuePack = await CustomerValuePack.query()
      .where(CustomerValuePack.queryColumn('customerId'), txn.customerId)
      .andWhere(CustomerValuePack.queryColumn('orderId'), txn.orderId)
      .first();

    if (!customerValuePack) {
      if (newTransactionStatus === PaymentTransactionStatusEnum.SUCCESS) {
        customerValuePack = await CustomerValuePack.validateCreate({
          customerId: txn.customerId,
          valuePackId: txn.valuePackId,
          valuePack: meta.valuePack,
          transactionStatus: PaymentTransactionStatusEnum.PENDING,
          retryCount: 0,
          price: Number(airpayOrderConfirmationResponse.AMOUNT),
          orderId: txn.orderId,
          isRefunded,
          wasSuccess,
          transactionId: txn.id,
          meta: {
            termsAcceptanceDate: DateTime.local().toUTC().toSQL() as unknown as string,
          },
          isTermsAccepted: true,
        });

        Event.emit('thriwe:purchase_value_pack', {
          customerValuePackId: customerValuePack.id,
        });
      }
    } else {
      await CustomerValuePack.updateOneBy(
        { orderId: txn.orderId },
        {
          transactionStatus: status,
          isRefunded,
          wasSuccess,
          remark,
        },
      );
    }

    if (
      !(
        airpayOrderConfirmationResponse.TRANSACTIONSTATUS ===
          txn?.meta?.transactionCallbackResponse?.TRANSACTIONSTATUS &&
        airpayOrderConfirmationResponse.TRANSACTIONPAYMENTSTATUS ===
          txn?.meta?.transactionCallbackResponse?.TRANSACTIONPAYMENTSTATUS
      ) &&
      canTriggerEvent
    ) {
      Event.emit('clevertap:value_pack_payment_status', {
        customerId: txn.customerId,
        orderId: txn.orderId,
      });

      Event.emit('singular:value_pack_payment_status', {
        customerId: txn.customerId,
        orderId: txn.orderId,
      });

      Event.emit('clevertap:value_pack_payment_status_pg', {
        customerId: txn.customerId,
        orderId: txn.orderId,
      });
    }
  }

  private async initiateRefundAndUpdatePaymentTransaction(paymentTransaction: PaymentTransaction): Promise<void> {
    if (paymentTransaction.productType === AirpayTransactionProductTypeEnum.REWARD) {
      return this.initiateRewardsRefundAndUpdatePaymentTransaction(paymentTransaction);
    }
  }

  private async initiateRewardsRefundAndUpdatePaymentTransaction(
    paymentTransaction: PaymentTransaction,
  ): Promise<void> {
    if (paymentTransaction.transactionStatus === PaymentTransactionStatusEnum.REFUND_INITIATED) {
      return;
    }

    const paymentTransactionMeta = Object.assign({}, paymentTransaction.meta, {
      refundInitiationDate: DateTime.now(),
    });

    await PaymentTransaction.updateOneBy(
      { id: paymentTransaction.id },
      {
        meta: paymentTransactionMeta,
        transactionStatus: PaymentTransactionStatusEnum.REFUND_INITIATED,
      },
    );

    // Payment only reports the fact here — whether this means transitioning
    // an ASSIGNED CustomerReward to REFUND_INITIATED, or treating it as a
    // cancel because nothing was ever assigned, depends entirely on
    // reward-service's own CustomerReward state, so that decision is made
    // there now (PaymentRefundConfirmedHandler), not guessed at here from a
    // local CustomerReward table that no longer receives writes for
    // post-migration purchases.
    if (paymentTransaction.rewardServiceTransactionId) {
      await RewardPaymentRefundConfirmedProducer.send({
        rewardsTransactionId: paymentTransaction.rewardServiceTransactionId,
      });
    }
  }

  private async handleFlightBookingStatusUpdate({
    paymentTransaction,
    status,
    response,
  }: {
    paymentTransaction: PaymentTransaction;
    status: PaymentTransactionStatusEnum;
    response: Partial<OrderConfirmationResponseDataType | AirpayTransactionCallbackApiResponseType>;
  }): Promise<void> {
    //eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rrn = (response as any)?.RRN?.trim() || undefined;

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
      //eslint-disable-next-line @typescript-eslint/no-explicit-any
      const failureReason = (response as any)?.MESSAGE || (response as any)?.STATUSMESSAGE || 'Payment failed';
      await PaymentCallbackService.dispatchFlightBookingCallback(
        paymentTransaction,
        BookingPaymentCallbackEventTypeEnum.PAYMENT_FAILURE,
        failureReason as string,
        rrn,
      );
    }
    // Other statuses (REFUND, TRANSACTION_IN_PROCESS, PENDING) are handled separately or don't require action
  }

  public canUpdateAirpayStatus(
    transactionStatus: PaymentTransactionStatusEnum,
    upcomingTransactionStatus?: PaymentTransactionStatusEnum,
  ): boolean {
    return (
      [PaymentTransactionStatusEnum.PENDING, PaymentTransactionStatusEnum.TRANSACTION_IN_PROCESS].includes(
        transactionStatus,
      ) ||
      (transactionStatus === PaymentTransactionStatusEnum.REFUND_INITIATED &&
        (!upcomingTransactionStatus || upcomingTransactionStatus === PaymentTransactionStatusEnum.REFUND))
    );
  }
}

export default new AirpayService();
