import UnProcessableException from 'App/Exceptions/UnProcessableException';
import IobRazorpayRequestResponseLog from 'App/Models/IobRazorpayRequestResponseLog';
import IobRazorpayOrder from 'App/Models/IobRazorpayOrder';
import IobRazorpayPayment from 'App/Models/IobRazorpayPayment';
import _ from 'lodash';
import { RazorpayStepEnum, RazorpayRefundSpeedEnum } from './contracts';
import CreateOrderApiService, { CreateOrderRequestDataType } from './CreateOrder';
import FetchOrderPaymentsApiService from './FetchOrderPayments';
import IobCustomerDetail from 'App/Models/IobCustomerDetail';
import IobCustomerDetailsNovio from 'App/Models/IobCustomerDetailsNovio';
import FetchPaymentApiService from './FetchPayment';
import CreateRefundApiService from './CreateRefund';
import FetchRefundApiService from './FetchRefund';
import {
  RazorpayFailureReasonEnum,
  RazorpayMidSourceEnum,
  RazorpayOrderRefundStatusEnum,
  RazorpayOrderStatusEnum,
  RazorpayPaymentStatusEnum,
  RazorpayRefundStatusEnum,
} from 'Contracts/enums/Razorpay';
import IobRazorpayRefund from 'App/Models/IobRazorpayRefund';
import Utils from 'App/Utils/Utils';
import MonitoringService from 'App/Services/MonitoringService';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import { DateTime } from 'luxon';
import IobCustomerService from 'App/Services/IobCustomerService';
import IobHelper from '../Lenders/IOB/IobHelper';
import { MixPanelEventsEnum } from '../MixPanel/contract/enums';
import { CleverTapEventEnum } from '../CleverTap/contract/enums';

class RazorPayService {
  public async createOrder(
    iobCustomerDetail: IobCustomerDetail,
    data: {
      amount: number;
      source: RazorpayMidSourceEnum;
      accountNumber?: string;
      ifscCode?: string;
      accountHolderName?: string;
    },
  ): Promise<{ orderId: string }> {
    const createOrderService = new CreateOrderApiService(data.source);
    const receipt = `receipt#${Date.now()}`;

    const amountInPaise = data.amount * 100;

    const orderRequestData: CreateOrderRequestDataType = {
      amount: amountInPaise,
      receipt,
      ...(data.source === RazorpayMidSourceEnum.TPV_VERIFICATION &&
      data.accountNumber &&
      data.ifscCode &&
      data.accountHolderName
        ? {
            bankAccount: {
              accountNumber: data.accountNumber,
              ifscCode: data.ifscCode,
              name: data.accountHolderName,
            },
          }
        : {}),
    };

    let orderResponse;
    let responseTime;
    let razorpayRequestResponseLog: IobRazorpayRequestResponseLog | null = null;

    try {
      orderResponse = await createOrderService.call(orderRequestData);

      razorpayRequestResponseLog = await IobRazorpayRequestResponseLog.validateCreate({
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
        step: RazorpayStepEnum.CREATE_ORDER,
        request: orderRequestData,
        ..._.omit(orderResponse, ['isError']),
      });
      responseTime = orderResponse.responseTime;
    } catch (error) {
      razorpayRequestResponseLog = await IobRazorpayRequestResponseLog.validateCreate({
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
        step: RazorpayStepEnum.CREATE_ORDER,
        request: orderRequestData,
        errorDetails: Utils.collectionToString(error.messages || error.message || error),
      });
    }

    const isSuccessResponse = !orderResponse?.isError && orderResponse?.response?.id;

    MonitoringService.logMetric({
      code: MonitoringCode.IOB_RAZORPAY_CREATE_ORDER,
      status: isSuccessResponse ? 'success' : 'error',
      responseTime,
      response: orderResponse?.response,
    });

    if (!isSuccessResponse) {
      const failedReason = orderResponse?.response?.error?.description as string | undefined;

      IobHelper.sendApiEvent({
        clevertapEventName: CleverTapEventEnum.IOB_ORDER_CREATION_FAILED,
        mixpanelEventName: MixPanelEventsEnum.IOB_ORDER_CREATION_FAILED,
        eventData: {
          customerId: iobCustomerDetail.customerId,
          failedReason,
        },
      });

      const razorpayErrorMessageMap: Record<string, string> = {
        'Bank code provided is invalid.':
          'This bank account is not supported. Please try with a different bank account.',
      };

      const userMessage =
        (failedReason && razorpayErrorMessageMap[failedReason]) || 'Failed to initiate payment. Please try again.';

      throw new UnProcessableException(userMessage);
    }

    const razorpayOrder = await IobRazorpayOrder.validateCreate({
      customerId: iobCustomerDetail.customerId,
      iobCustomerDetailId: iobCustomerDetail.id,
      orderId: orderResponse?.response?.id,
      orderAmount: amountInPaise,
      orderCurrency: 'INR',
      orderReceipt: receipt,
      orderStatus: RazorpayOrderStatusEnum.CREATED,
      source: data.source,
    });

    await IobRazorpayRequestResponseLog.validateUpdate(razorpayRequestResponseLog.id, {
      iobRazorpayOrderId: razorpayOrder.id,
    });

    return { orderId: orderResponse?.response?.id as string };
  }

  public async fetchPaymentStatus({
    source,
    orderId,
    paymentId,
    customerId,
    iobRazorpayOrderId,
    iobCustomerDetailId,
    isSignatureVerified = false,
  }: {
    source: RazorpayMidSourceEnum;
    orderId: string;
    paymentId: string;
    customerId: number;
    iobRazorpayOrderId: number;
    iobCustomerDetailId: number;
    isSignatureVerified?: boolean;
  }): Promise<{ status: RazorpayPaymentStatusEnum; errorReason?: string }> {
    const fetchPaymentService = new FetchPaymentApiService(source);
    let fetchPaymentResponse;
    let fetchPaymentResponseTime;

    try {
      fetchPaymentResponse = await fetchPaymentService.call({ paymentId });

      await IobRazorpayRequestResponseLog.validateCreate({
        customerId,
        iobCustomerDetailId,
        iobRazorpayOrderId,
        step: RazorpayStepEnum.FETCH_PAYMENT,
        request: { paymentId },
        ..._.omit(fetchPaymentResponse, ['isError']),
      });
      fetchPaymentResponseTime = fetchPaymentResponse.responseTime;
    } catch (error) {
      await IobRazorpayRequestResponseLog.validateCreate({
        customerId,
        iobCustomerDetailId,
        iobRazorpayOrderId,
        step: RazorpayStepEnum.FETCH_PAYMENT,
        request: { paymentId },
        errorDetails: Utils.collectionToString(error.messages || error.message || error),
      });
    }

    const isFetchPaymentSuccess =
      !!fetchPaymentResponse && !fetchPaymentResponse.isError && !fetchPaymentResponse.response?.error;

    MonitoringService.logMetric({
      code: MonitoringCode.IOB_RAZORPAY_FETCH_PAYMENT,
      status: isFetchPaymentSuccess ? 'success' : 'error',
      responseTime: fetchPaymentResponseTime,
      response: fetchPaymentResponse?.response,
    });

    if (!isFetchPaymentSuccess) {
      throw new UnProcessableException('Unable to fetch payment details from Razorpay');
    }

    const paymentResponse = fetchPaymentResponse?.response;

    if (!paymentResponse) {
      return { status: RazorpayPaymentStatusEnum.CREATED };
    }

    if (paymentResponse.orderId !== orderId) {
      throw new UnProcessableException('Payment order mismatch');
    }

    const statusMap: Record<string, RazorpayPaymentStatusEnum> = {
      created: RazorpayPaymentStatusEnum.CREATED,
      authorized: RazorpayPaymentStatusEnum.AUTHORIZED,
      captured: RazorpayPaymentStatusEnum.CAPTURED,
      failed: RazorpayPaymentStatusEnum.FAILED,
      refunded: RazorpayPaymentStatusEnum.REFUNDED,
    };

    const mappedStatus = statusMap[paymentResponse.status as string] || RazorpayPaymentStatusEnum.CREATED;
    const errorReason =
      mappedStatus === RazorpayPaymentStatusEnum.FAILED
        ? (paymentResponse.errorReason as string | undefined)
        : undefined;

    const iobRazorpayPayment = await this.upsertPayment({
      iobRazorpayOrderId,
      paymentId,
      amount: paymentResponse.amount as number,
      status: mappedStatus,
      meta: { createdBy: 'fetchPayment', ...(errorReason ? { errorReason } : {}) },
      isSignatureVerified,
    });

    if (paymentResponse.status === 'refunded') {
      await IobRazorpayRefund.updateOrCreate(
        {
          iobRazorpayPaymentId: iobRazorpayPayment.id,
        },
        {
          refundId: `implicit_${paymentId}`,
          iobRazorpayOrderId,
          amount: paymentResponse.amountRefunded || paymentResponse.amount,
          status: RazorpayRefundStatusEnum.PROCESSED,
          meta: { source: 'fetchPayment', raw: paymentResponse },
        },
      );

      await IobRazorpayOrder.query()
        .where('id', iobRazorpayOrderId)
        .update({ refundStatus: RazorpayOrderRefundStatusEnum.PROCESSED, orderStatus: RazorpayOrderStatusEnum.PAID });
    }

    return { status: mappedStatus, errorReason };
  }

  public async fetchOrderPayments({
    source,
    orderId,
    customerId,
    iobRazorpayOrderId,
    iobCustomerDetailId,
  }: {
    source: RazorpayMidSourceEnum;
    orderId: string;
    customerId: number;
    iobRazorpayOrderId: number;
    iobCustomerDetailId: number;
  }): Promise<{ status: RazorpayPaymentStatusEnum; paymentId?: string; isRefunded?: boolean; errorReason?: string }> {
    const service = new FetchOrderPaymentsApiService(source);
    let fetchPaymentResponse;
    let fetchOrderPaymentsResponseTime;

    try {
      fetchPaymentResponse = await service.call({ orderId });

      await IobRazorpayRequestResponseLog.validateCreate({
        customerId,
        iobCustomerDetailId,
        iobRazorpayOrderId,
        step: RazorpayStepEnum.FETCH_ORDER_PAYMENTS,
        request: { orderId },
        ..._.omit(fetchPaymentResponse, ['isError']),
      });
      fetchOrderPaymentsResponseTime = fetchPaymentResponse.responseTime;
    } catch (error) {
      await IobRazorpayRequestResponseLog.validateCreate({
        customerId,
        iobCustomerDetailId,
        iobRazorpayOrderId,
        step: RazorpayStepEnum.FETCH_ORDER_PAYMENTS,
        request: { orderId },
        errorDetails: Utils.collectionToString(error.messages || error.message || error),
      });
    }

    const isFetchOrderPaymentsSuccess = !!fetchPaymentResponse && !fetchPaymentResponse.isError;

    MonitoringService.logMetric({
      code: MonitoringCode.IOB_RAZORPAY_FETCH_ORDER_PAYMENTS,
      status: isFetchOrderPaymentsSuccess ? 'success' : 'error',
      responseTime: fetchOrderPaymentsResponseTime,
      response: fetchPaymentResponse?.response,
    });

    if (!isFetchOrderPaymentsSuccess) {
      throw new UnProcessableException('Unable to fetch payment details from Razorpay');
    }

    const payments = fetchPaymentResponse?.response?.items || [];

    if (!payments.length) {
      return { status: RazorpayPaymentStatusEnum.CREATED };
    }

    const sortedPayments = _.orderBy(payments, ['createdAt', 'created_at'], ['desc', 'desc']);

    let finalStatus: RazorpayPaymentStatusEnum = RazorpayPaymentStatusEnum.CREATED;
    let finalPaymentId: string | undefined;
    let finalErrorReason: string | undefined;
    let hasCapturedPayment = false;
    let isRefunded = false;

    for (const payment of sortedPayments) {
      const status = payment.status;

      let mappedStatus: RazorpayPaymentStatusEnum;

      if (status === 'captured' || status === 'refunded') {
        mappedStatus = RazorpayPaymentStatusEnum.CAPTURED;
      } else if (status === 'failed') {
        mappedStatus = RazorpayPaymentStatusEnum.FAILED;
      } else if (status === 'authorized') {
        mappedStatus = RazorpayPaymentStatusEnum.AUTHORIZED;
      } else {
        mappedStatus = RazorpayPaymentStatusEnum.CREATED;
      }

      const iobPayment = await this.upsertPayment({
        iobRazorpayOrderId,
        paymentId: payment.id,
        amount: payment.amount,
        status: mappedStatus,
        meta: {
          createdBy: 'fetchOrderPayments',
          ...(mappedStatus === RazorpayPaymentStatusEnum.FAILED && payment.errorReason
            ? { errorReason: payment.errorReason }
            : {}),
        },
      });

      if (status === 'refunded') {
        isRefunded = true;
        await IobRazorpayRefund.updateOrCreate(
          {
            iobRazorpayPaymentId: iobPayment.id,
          },
          {
            refundId: `implicit_${payment.id}`,
            iobRazorpayOrderId,
            amount: payment.amountRefunded || payment.amount,
            status: RazorpayRefundStatusEnum.PROCESSED,
            meta: { source: 'fetchOrderPayments', raw: payment },
          },
        );

        await IobRazorpayPayment.updateOneBy(
          { paymentId: iobPayment.paymentId },
          { status: RazorpayPaymentStatusEnum.REFUNDED },
        );
      }

      if (mappedStatus === RazorpayPaymentStatusEnum.CAPTURED) {
        finalPaymentId = payment.id;
        hasCapturedPayment = true;
      } else if (
        mappedStatus === RazorpayPaymentStatusEnum.FAILED &&
        !hasCapturedPayment &&
        finalStatus !== RazorpayPaymentStatusEnum.FAILED
      ) {
        finalStatus = RazorpayPaymentStatusEnum.FAILED;
        finalPaymentId = payment.id;
        finalErrorReason = payment.errorReason as string | undefined;
      } else if (
        mappedStatus === RazorpayPaymentStatusEnum.AUTHORIZED &&
        finalStatus !== RazorpayPaymentStatusEnum.FAILED &&
        !hasCapturedPayment
      ) {
        finalStatus = RazorpayPaymentStatusEnum.AUTHORIZED;
      }
    }

    if (isRefunded) {
      await IobRazorpayOrder.query()
        .where('id', iobRazorpayOrderId)
        .update({ orderStatus: RazorpayOrderStatusEnum.PAID, refundStatus: RazorpayOrderRefundStatusEnum.PROCESSED });
    }

    if (hasCapturedPayment) {
      if (isRefunded) {
        return {
          status: RazorpayPaymentStatusEnum.FAILED,
          paymentId: finalPaymentId,
          isRefunded,
        };
      }

      return {
        status: RazorpayPaymentStatusEnum.CAPTURED,
        paymentId: finalPaymentId,
      };
    }

    return {
      status: finalStatus,
      paymentId: finalPaymentId,
      errorReason: finalErrorReason,
    };
  }

  public async upsertPayment({
    iobRazorpayOrderId,
    paymentId,
    amount,
    status,
    isSignatureVerified = false,
    meta = {},
  }: {
    iobRazorpayOrderId: number;
    paymentId: string;
    amount: number;
    status: RazorpayPaymentStatusEnum;
    isSignatureVerified?: boolean;
    meta?: Record<string, unknown>;
  }): Promise<IobRazorpayPayment> {
    const statusPriority: Record<RazorpayPaymentStatusEnum, number> = {
      [RazorpayPaymentStatusEnum.CREATED]: 1,
      [RazorpayPaymentStatusEnum.AUTHORIZED]: 2,
      [RazorpayPaymentStatusEnum.FAILED]: 3,
      [RazorpayPaymentStatusEnum.CAPTURED]: 4,
      [RazorpayPaymentStatusEnum.REFUNDED]: 5,
    };

    let payment = await IobRazorpayPayment.findBy('paymentId', paymentId);

    if (payment) {
      const shouldUpdateStatus = statusPriority[status] >= statusPriority[payment.status];

      await IobRazorpayPayment.validateUpdate(payment.id, {
        status: shouldUpdateStatus ? status : payment.status,
        isSignatureVerified: isSignatureVerified || payment.isSignatureVerified,
        meta: { ...(payment.meta || {}), ...meta },
      });

      payment = await IobRazorpayPayment.find(payment.id);
    } else {
      try {
        payment = await IobRazorpayPayment.validateCreate({
          iobRazorpayOrderId,
          paymentId,
          amount,
          status,
          isSignatureVerified,
          meta,
        });
      } catch (error) {
        // concurrent insert won the race; fall back to update
        if (error?.code !== '23505') {
          throw new UnProcessableException('We’re checking your payment status. Please wait a moment.');
        }

        payment = await IobRazorpayPayment.findBy('paymentId', paymentId);
        if (payment) {
          const shouldUpdateStatus = statusPriority[status] >= statusPriority[payment.status];

          await IobRazorpayPayment.validateUpdate(payment.id, {
            status: shouldUpdateStatus ? status : payment.status,
            isSignatureVerified: isSignatureVerified || payment.isSignatureVerified,
            meta: { ...(payment.meta || {}), ...meta },
          });

          payment = await IobRazorpayPayment.find(payment.id);
        } else {
          throw new UnProcessableException('Something went wrong while processing your payment. Please try again.');
        }
      }
    }

    return payment as IobRazorpayPayment;
  }

  public async findOrderByOrderId(orderId: string): Promise<IobRazorpayOrder | null> {
    return IobRazorpayOrder.findBy('orderId', orderId);
  }

  public async findPaymentByPaymentId(paymentId: string): Promise<IobRazorpayPayment | null> {
    return IobRazorpayPayment.findBy('paymentId', paymentId);
  }

  public async findLatestOrderByCustomerDetailId(iobCustomerDetailId: number): Promise<IobRazorpayOrder | null> {
    return IobRazorpayOrder.query()
      .where('iobCustomerDetailId', iobCustomerDetailId)
      .orderBy('createdAt', 'desc')
      .first();
  }

  public async createRefund({
    source,
    paymentId,
    customerId,
    iobRazorpayOrderId,
    iobRazorpayPaymentId,
    iobCustomerDetailId,
    reason,
  }: {
    source: RazorpayMidSourceEnum;
    paymentId: string;
    customerId: number;
    iobRazorpayOrderId: number;
    iobRazorpayPaymentId: number;
    iobCustomerDetailId: number;
    reason?: string;
  }): Promise<{ refundId: string; status: RazorpayRefundStatusEnum }> {
    const receipt = `refund#${Date.now()}`;
    const refundRequestData = {
      receipt,
      paymentId,
      speed: RazorpayRefundSpeedEnum.NORMAL,
    };

    const createRefundService = new CreateRefundApiService(source);
    let refundResponse;
    let refundResponseTime;

    try {
      refundResponse = await createRefundService.call(refundRequestData);

      await IobRazorpayRequestResponseLog.validateCreate({
        customerId,
        iobCustomerDetailId,
        iobRazorpayOrderId,
        step: RazorpayStepEnum.CREATE_REFUND,
        request: refundRequestData,
        ..._.omit(refundResponse, ['isError']),
      });
      refundResponseTime = refundResponse.responseTime;
    } catch (error) {
      await IobRazorpayRequestResponseLog.validateCreate({
        customerId,
        iobCustomerDetailId,
        iobRazorpayOrderId,
        step: RazorpayStepEnum.CREATE_REFUND,
        request: refundRequestData,
        errorDetails: Utils.collectionToString(error.messages || error.message || error),
      });
    }

    const isRefundSuccess = !refundResponse?.isError && refundResponse?.response?.id;

    MonitoringService.logMetric({
      code: MonitoringCode.IOB_RAZORPAY_CREATE_REFUND,
      status: isRefundSuccess ? 'success' : 'error',
      responseTime: refundResponseTime,
      response: refundResponse?.response,
    });

    if (!isRefundSuccess || !refundResponse?.response) {
      const errorMsg = refundResponse?.response?.error?.description || 'Failed to initiate refund. Please try again.';

      // Razorpay returns this error when a payment was already refunded by a prior attempt
      // (e.g. dispute raise by customer, Razorpay refund from their end). Treat it as processed
      const isAlreadyRefundedError = /already\s+refunded|fully\s+refunded/i.test(errorMsg);

      const payment = await IobRazorpayPayment.findBy('id', iobRazorpayPaymentId);
      const status = isAlreadyRefundedError ? RazorpayRefundStatusEnum.PROCESSED : RazorpayRefundStatusEnum.FAILED;
      const refundId = `${isAlreadyRefundedError ? 'already_refunded' : 'failed'}_${paymentId}_${Date.now()}`;

      await IobRazorpayRefund.updateOrCreate(
        {
          iobRazorpayPaymentId,
        },
        {
          refundId,
          iobRazorpayOrderId,
          amount: payment?.amount ?? 0,
          status,
          reason,
          meta: { createdBy: 'createRefund', error: errorMsg },
        },
      );

      if (!isAlreadyRefundedError) {
        throw new UnProcessableException(errorMsg);
      }

      await IobRazorpayPayment.updateOneBy(
        { paymentId },
        {
          status: RazorpayPaymentStatusEnum.REFUNDED,
        },
      );

      await IobRazorpayOrder.query()
        .where('id', iobRazorpayOrderId)
        .update({ refundStatus: RazorpayOrderRefundStatusEnum.PROCESSED });

      IobHelper.emitApiEvent({
        clevertapEventName: CleverTapEventEnum.IOB_REFUND_PROCESSED,
        mixpanelEventName: MixPanelEventsEnum.IOB_REFUND_PROCESSED,
        eventData: {
          customerId,
        },
      });

      return {
        refundId,
        status,
      };
    }

    IobHelper.emitApiEvent({
      clevertapEventName: CleverTapEventEnum.IOB_REFUND_INITIATED,
      mixpanelEventName: MixPanelEventsEnum.IOB_REFUND_INITIATED,
      eventData: {
        customerId,
      },
    });

    const statusMap: Record<string, RazorpayRefundStatusEnum> = {
      pending: RazorpayRefundStatusEnum.PENDING,
      processed: RazorpayRefundStatusEnum.PROCESSED,
      failed: RazorpayRefundStatusEnum.FAILED,
    };

    const refundData = refundResponse.response;
    const mappedStatus = statusMap[refundData.status as string] || RazorpayRefundStatusEnum.PENDING;

    await IobRazorpayRefund.updateOrCreate(
      {
        iobRazorpayPaymentId,
      },
      {
        refundId: refundData.id as string,
        iobRazorpayOrderId,
        amount: refundData.amount as number,
        status: mappedStatus,
        reason,
        meta: { createdBy: 'createRefund', raw: refundData },
      },
    );

    if (mappedStatus === RazorpayRefundStatusEnum.PROCESSED) {
      await IobRazorpayPayment.updateOneBy(
        { paymentId },
        {
          status: RazorpayPaymentStatusEnum.REFUNDED,
        },
      );

      IobHelper.emitApiEvent({
        clevertapEventName: CleverTapEventEnum.IOB_REFUND_PROCESSED,
        mixpanelEventName: MixPanelEventsEnum.IOB_REFUND_PROCESSED,
        eventData: {
          customerId,
        },
      });
    }

    await IobRazorpayOrder.query()
      .where('id', iobRazorpayOrderId)
      .update({
        refundStatus:
          mappedStatus === RazorpayRefundStatusEnum.PROCESSED
            ? RazorpayOrderRefundStatusEnum.PROCESSED
            : mappedStatus === RazorpayRefundStatusEnum.FAILED
            ? RazorpayOrderRefundStatusEnum.FAILED
            : RazorpayOrderRefundStatusEnum.INITIATED,
      });

    return {
      refundId: refundData.id as string,
      status: mappedStatus,
    };
  }

  public async fetchRefundStatus(iobCustomerDetail: IobCustomerDetail): Promise<RazorpayRefundStatusEnum | void> {
    const latestOrder = await IobRazorpayOrder.query()
      .where('iobCustomerDetailId', iobCustomerDetail.id)
      .orderBy('id', 'desc')
      .first();

    if (!latestOrder) {
      throw new UnProcessableException('Razorpay order not found.');
    }

    if (latestOrder.refundStatus !== RazorpayOrderRefundStatusEnum.INITIATED) {
      return;
    }

    const latestRefund = await IobRazorpayRefund.query()
      .where('iobRazorpayOrderId', latestOrder.id)
      .orderBy('id', 'desc')
      .first();

    if (!latestRefund) {
      throw new UnProcessableException('Razorpay refund not found.');
    }

    const refundId = latestRefund.refundId;
    const customerId = iobCustomerDetail.customerId;
    const iobRazorpayOrderId = latestOrder.id;
    const iobRazorpayPaymentId = latestRefund.iobRazorpayPaymentId;
    const iobCustomerDetailId = iobCustomerDetail.id;

    const fetchRefundService = new FetchRefundApiService(latestOrder.source);
    let fetchRefundResponse;
    let fetchRefundResponseTime;

    try {
      fetchRefundResponse = await fetchRefundService.call({ refundId });

      await IobRazorpayRequestResponseLog.validateCreate({
        customerId,
        iobCustomerDetailId,
        iobRazorpayOrderId,
        step: RazorpayStepEnum.FETCH_REFUND,
        request: { refundId },
        ..._.omit(fetchRefundResponse, ['isError']),
      });
      fetchRefundResponseTime = fetchRefundResponse.responseTime;
    } catch (error) {
      await IobRazorpayRequestResponseLog.validateCreate({
        customerId,
        iobCustomerDetailId,
        iobRazorpayOrderId,
        step: RazorpayStepEnum.FETCH_REFUND,
        request: { refundId },
        errorDetails: Utils.collectionToString(error.messages || error.message || error),
      });
    }

    const isFetchRefundSuccess =
      !!fetchRefundResponse && !fetchRefundResponse.isError && !fetchRefundResponse.response?.error;

    MonitoringService.logMetric({
      code: MonitoringCode.IOB_RAZORPAY_FETCH_REFUND,
      status: isFetchRefundSuccess ? 'success' : 'error',
      responseTime: fetchRefundResponseTime,
      response: fetchRefundResponse?.response,
    });

    if (!isFetchRefundSuccess) {
      throw new UnProcessableException('Unable to fetch refund details from Razorpay');
    }

    const refundResponse = fetchRefundResponse?.response;

    const statusMap: Record<string, RazorpayRefundStatusEnum> = {
      pending: RazorpayRefundStatusEnum.PENDING,
      processed: RazorpayRefundStatusEnum.PROCESSED,
      failed: RazorpayRefundStatusEnum.FAILED,
    };

    const mappedStatus = statusMap[refundResponse?.status as string] || RazorpayRefundStatusEnum.PENDING;

    await IobRazorpayRefund.query()
      .where('iobRazorpayPaymentId', iobRazorpayPaymentId)
      .update({
        status: mappedStatus,
        meta: { source: 'fetchRefund', raw: refundResponse },
      });

    await IobRazorpayOrder.query()
      .where('id', iobRazorpayOrderId)
      .update({
        refundStatus:
          mappedStatus === RazorpayRefundStatusEnum.PROCESSED
            ? RazorpayOrderRefundStatusEnum.PROCESSED
            : mappedStatus === RazorpayRefundStatusEnum.FAILED
            ? RazorpayOrderRefundStatusEnum.FAILED
            : RazorpayOrderRefundStatusEnum.INITIATED,
      });

    if (mappedStatus === RazorpayRefundStatusEnum.PROCESSED) {
      await IobRazorpayPayment.updateOneBy(
        { id: iobRazorpayPaymentId },
        {
          status: RazorpayPaymentStatusEnum.REFUNDED,
        },
      );

      IobHelper.emitApiEvent({
        clevertapEventName: CleverTapEventEnum.IOB_REFUND_PROCESSED,
        mixpanelEventName: MixPanelEventsEnum.IOB_REFUND_PROCESSED,
        eventData: {
          customerId,
        },
      });
    }

    if (mappedStatus !== RazorpayRefundStatusEnum.PENDING) {
      await IobCustomerDetail.validateUpdate(iobCustomerDetail.id, {
        meta: Object.assign(
          iobCustomerDetail.meta ?? {},
          mappedStatus === RazorpayRefundStatusEnum.PROCESSED
            ? { isRefundSuccess: true, refundSuccessAt: DateTime.now() }
            : { isRefundSuccess: false, refundFailureAt: DateTime.now() },
        ),
      });

      try {
        await IobCustomerDetailsNovio.validateUpdate(
          iobCustomerDetail.id,
          mappedStatus === RazorpayRefundStatusEnum.PROCESSED
            ? { isRefundSuccess: true, refundSuccessAt: DateTime.now() }
            : { isRefundSuccess: false, refundFailureAt: DateTime.now() },
        );
      } catch (error) {
        MonitoringService.logMetric({
          code: MonitoringCode.IOB_NOVIO_SYNC_REFUND_STATUS,
          status: 'error',
          error: { message: error instanceof Error ? error.message : String(error) },
          attributes: { customerId: iobCustomerDetail.customerId },
        });
      }
    }

    return mappedStatus;
  }

  public async checkPaymentStatus(iobCustomerDetail: IobCustomerDetail): Promise<void> {
    const razopayOrder = await IobRazorpayOrder.query()
      .where('iobCustomerDetailId', iobCustomerDetail.id)
      .orderBy('createdAt', 'desc')
      .first();

    if (!razopayOrder) {
      throw new UnProcessableException('Razorpay order not found.');
    }

    const latestPayment = await IobRazorpayPayment.query()
      .where('iobRazorpayOrderId', razopayOrder.id)
      .orderBy('createdAt', 'desc')
      .first();

    // Skip if already in a terminal state
    if (
      razopayOrder.refundStatus ||
      razopayOrder.orderStatus === RazorpayOrderStatusEnum.PAID ||
      razopayOrder.orderStatus === RazorpayOrderStatusEnum.FAILED ||
      razopayOrder.orderStatus === RazorpayOrderStatusEnum.EXPIRED
    ) {
      return;
    }

    const baseTime = latestPayment?.createdAt ?? razopayOrder.createdAt;
    const diffInSeconds = DateTime.local().diff(baseTime, 'seconds').seconds;

    // Fetch latest from Razorpay
    const {
      status: paymentStatus,
      isRefunded,
      errorReason,
    } = await this.fetchOrderPayments({
      source: razopayOrder.source,
      orderId: razopayOrder.orderId,
      customerId: razopayOrder.customerId,
      iobRazorpayOrderId: razopayOrder.id,
      iobCustomerDetailId: razopayOrder.iobCustomerDetailId,
    });

    // Derive order status
    const newOrderStatus =
      paymentStatus === RazorpayPaymentStatusEnum.CAPTURED || isRefunded
        ? RazorpayOrderStatusEnum.PAID
        : paymentStatus === RazorpayPaymentStatusEnum.FAILED
        ? RazorpayOrderStatusEnum.FAILED
        : RazorpayOrderStatusEnum.CREATED;

    // Safe update to prevent overwrite of final states
    const [updatedRows] = await IobRazorpayOrder.query()
      .where('id', razopayOrder.id)
      .whereNotIn('orderStatus', [
        RazorpayOrderStatusEnum.PAID,
        RazorpayOrderStatusEnum.FAILED,
        RazorpayOrderStatusEnum.EXPIRED,
      ])
      .update({ orderStatus: newOrderStatus });

    if (updatedRows > 0) {
      await IobCustomerService.updateIobCustomerPaymentStatus(
        iobCustomerDetail,
        paymentStatus,
        razopayOrder.id,
        errorReason,
      );

      if (paymentStatus === RazorpayPaymentStatusEnum.CAPTURED) {
        MonitoringService.logMetric({
          code: MonitoringCode.IOB_PAYMENT_COMPLETED,
          status: 'success',
          attributes: {
            customerId: iobCustomerDetail.customerId,
            orderId: razopayOrder.orderId,
          },
        });
      }
    } else if (isRefunded) {
      await IobCustomerService.updateIobCustomerPaymentStatus(
        iobCustomerDetail,
        RazorpayPaymentStatusEnum.FAILED,
        razopayOrder.id,
      );
    }

    const isTimeoutExceeded = diffInSeconds > 20 * 60; // 20 minutes

    if (
      isTimeoutExceeded &&
      [RazorpayPaymentStatusEnum.CREATED, RazorpayPaymentStatusEnum.AUTHORIZED].includes(paymentStatus)
    ) {
      const [updatedRows] = await IobRazorpayOrder.query()
        .where('id', razopayOrder.id)
        .whereNotIn('orderStatus', [
          RazorpayOrderStatusEnum.PAID,
          RazorpayOrderStatusEnum.FAILED,
          RazorpayOrderStatusEnum.EXPIRED,
        ])
        .update({ orderStatus: RazorpayOrderStatusEnum.EXPIRED });

      if (updatedRows > 0) {
        await IobCustomerService.updateIobCustomerPaymentStatus(
          iobCustomerDetail,
          RazorpayPaymentStatusEnum.FAILED,
          razopayOrder.id,
          errorReason || RazorpayFailureReasonEnum.NOVIO_PAYMENT_TIMEOUT_EXCEEDED,
        );
      }
    }
  }

  public async handleExpiredOrderStatus(
    iobCustomerDetail: IobCustomerDetail,
    orderId: number | undefined,
  ): Promise<void> {
    if (!orderId) {
      throw new Error('Razorpay order id not found in queue log params.');
    }

    const iobRazorpayOrder = await IobRazorpayOrder.find(orderId);
    if (!iobRazorpayOrder) {
      throw new Error('Razorpay order not found with this order id.');
    }

    const { status, paymentId, isRefunded } = await this.fetchOrderPayments({
      source: iobRazorpayOrder.source,
      orderId: iobRazorpayOrder.orderId,
      customerId: iobCustomerDetail.customerId,
      iobRazorpayOrderId: orderId,
      iobCustomerDetailId: iobCustomerDetail.id,
    });

    if (status !== RazorpayPaymentStatusEnum.CAPTURED) {
      if (isRefunded) {
        const [updatedRows] = await IobRazorpayOrder.query()
          .where('id', orderId)
          .whereIn('orderStatus', [RazorpayOrderStatusEnum.EXPIRED, RazorpayOrderStatusEnum.FAILED])
          .whereNull('refundStatus')
          .update({
            orderStatus: RazorpayOrderStatusEnum.PAID,
            refundStatus: RazorpayOrderRefundStatusEnum.PROCESSED,
          });

        if (updatedRows > 0) {
          if (paymentId) {
            await IobRazorpayPayment.query()
              .where('paymentId', paymentId)
              .update({ status: RazorpayPaymentStatusEnum.REFUNDED });
          }
        }
      } else {
        // Guard: only update from EXPIRED to prevent overwriting PAID set by a concurrent webhook
        const [updatedRows] = await IobRazorpayOrder.query()
          .where('id', orderId)
          .where('orderStatus', RazorpayOrderStatusEnum.EXPIRED)
          .update({ orderStatus: RazorpayOrderStatusEnum.FAILED });

        if (updatedRows > 0) {
          if (paymentId) {
            await IobRazorpayPayment.query()
              .where('paymentId', paymentId)
              .update({ status: RazorpayPaymentStatusEnum.FAILED });
          }
        }
      }

      return;
    }

    const iobRazorpayPayment = await IobRazorpayPayment.findBy('paymentId', paymentId);
    if (!iobRazorpayPayment) {
      throw new Error('Razorpay payment not found for the captured payment.');
    }

    const [updatedRows] = await IobRazorpayOrder.query()
      .where('id', orderId)
      .whereIn('orderStatus', [RazorpayOrderStatusEnum.EXPIRED, RazorpayOrderStatusEnum.FAILED])
      .whereNull('refundStatus')
      .update({
        orderStatus: RazorpayOrderStatusEnum.PAID,
        refundStatus: RazorpayOrderRefundStatusEnum.INITIATED,
      });

    if (updatedRows === 0) {
      return;
    }

    try {
      await this.createRefund({
        customerId: iobCustomerDetail.customerId,
        iobCustomerDetailId: iobCustomerDetail.id,
        iobRazorpayOrderId: iobRazorpayOrder.id,
        iobRazorpayPaymentId: iobRazorpayPayment.id,
        paymentId: paymentId as string,
        source: iobRazorpayOrder.source,
        reason: 'Refund initiated due to expired/failed order status',
      });
    } catch (error) {
      await IobRazorpayOrder.query()
        .where('id', iobRazorpayOrder.id)
        .update({ refundStatus: RazorpayOrderRefundStatusEnum.FAILED });
    }
  }
}

export default new RazorPayService();
