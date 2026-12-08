import type { PaymentWebhook } from 'App/Libraries/RazorPay/contracts';
import { RazorpayWebhookPayloadType, RefundWebhook } from 'App/Libraries/RazorPay/contracts';
import RazorPayService from 'App/Libraries/RazorPay/index';
import IobCustomerDetail from 'App/Models/IobCustomerDetail';
import IobRazorpayOrder from 'App/Models/IobRazorpayOrder';
import IobRazorpayPayment from 'App/Models/IobRazorpayPayment';
import IobRazorpayRefund from 'App/Models/IobRazorpayRefund';
import IobRazorpayWebhookLog from 'App/Models/IobRazorpayWebhookLog';
import IobCustomerService from 'App/Services/IobCustomerService';
import {
  RazorpayMidSourceEnum,
  RazorpayOrderRefundStatusEnum,
  RazorpayOrderStatusEnum,
  RazorpayPaymentStatusEnum,
  RazorpayRefundStatusEnum,
} from 'Contracts/enums/Razorpay';
import { DateTime } from 'luxon';
import { BaseKafkaQueue } from './BaseKafkaQueue';
import MonitoringService from 'App/Services/MonitoringService';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';

type PayloadType = { razorpayWebhookLogId: number };

class RazorpayWebhookQueue extends BaseKafkaQueue<PayloadType> {
  protected async storeError({ razorpayWebhookLogId }: PayloadType, error: string): Promise<void> {
    await IobRazorpayWebhookLog.updateOneBy(
      { id: razorpayWebhookLogId },
      {
        error: true,
        errorDetails: error,
      },
    );
  }

  public async send(payload: RazorpayWebhookPayloadType, source: RazorpayMidSourceEnum): Promise<void> {
    const event = payload.event;

    if (!event) {
      return;
    }

    let entityId: string | undefined;

    if (this.isRefundWebhook(payload)) {
      entityId = payload.payload.refund.entity.id;
    } else {
      entityId = payload.payload.payment.entity.id;
    }

    let razorpayWebhookLog: IobRazorpayWebhookLog | null = null;

    try {
      const razorpayEventId = entityId ? `${event}_${entityId}` : null;

      razorpayWebhookLog = await IobRazorpayWebhookLog.validateCreate({
        razorpayEventId,
        webhookBody: JSON.stringify(payload),
        retryCount: 0,
        source,
      });

      await this.add({ razorpayWebhookLogId: razorpayWebhookLog.id });
    } catch (error) {
      if (error?.code === '23505' && error?.constraint === 'tbl_iob_razorpay_webhook_logs_razorpay_event_id_unique') {
        return;
      }

      const errorMessage = error instanceof Error ? error.message : String(error);
      if (razorpayWebhookLog) {
        await this.storeError({ razorpayWebhookLogId: razorpayWebhookLog.id }, errorMessage);
      }

      throw error;
    }
  }

  public async retry({ razorpayWebhookLogId }: PayloadType): Promise<void> {
    try {
      await this.add({ razorpayWebhookLogId });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      await this.storeError({ razorpayWebhookLogId }, errorMessage);
    }
  }

  public async process({ razorpayWebhookLogId }: PayloadType): Promise<boolean> {
    const webhookLog = await IobRazorpayWebhookLog.find(razorpayWebhookLogId);

    if (!webhookLog) {
      return false;
    }

    if (webhookLog.processed) {
      return true;
    }

    try {
      if (webhookLog.razorpayEventId) {
        const existing = await IobRazorpayWebhookLog.query()
          .where('razorpayEventId', webhookLog.razorpayEventId)
          .where('processed', true)
          .whereNot('id', webhookLog.id)
          .first();

        if (existing) {
          await IobRazorpayWebhookLog.updateOneBy(
            { id: webhookLog.id },
            {
              customerId: existing.customerId,
              iobCustomerDetailId: existing.iobCustomerDetailId,
              iobRazorpayOrderId: existing.iobRazorpayOrderId,
              source: existing.source,
              iobRazorpayPaymentId: existing.iobRazorpayPaymentId,
              processed: true,
              remark: 'Duplicate webhook',
              processedAt: DateTime.local(),
            },
          );
          return true;
        }
      }

      const payload: RazorpayWebhookPayloadType = JSON.parse(webhookLog.webhookBody);

      // REFUND WEBHOOK
      if (this.isRefundWebhook(payload)) {
        return await this.processRefundWebhook(webhookLog, payload);
      }

      // PAYMENT WEBHOOK
      return await this.processPaymentWebhook(webhookLog, payload);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      await this.storeError({ razorpayWebhookLogId }, errorMessage);
      return false;
    }
  }

  private async processRefundWebhook(webhookLog: IobRazorpayWebhookLog, payload: RefundWebhook): Promise<boolean> {
    const entity = payload.payload?.refund?.entity;

    if (!entity?.payment_id) {
      throw new Error('Invalid refund webhook payload');
    }

    let payment = await IobRazorpayPayment.findBy('paymentId', entity.payment_id);
    if (!payment) {
      const paymentEntity = payload.payload?.payment?.entity;

      if (!paymentEntity?.order_id) {
        throw new Error(
          `Payment not found for refund webhook and no payment entity in payload to recover it: ${entity.payment_id}`,
        );
      }

      const razorpayOrder = await RazorPayService.findOrderByOrderId(paymentEntity.order_id);
      if (!razorpayOrder) {
        throw new Error(`Order not found while backfilling payment for refund webhook: ${paymentEntity.order_id}`);
      }

      const mappedStatus: RazorpayPaymentStatusEnum =
        paymentEntity.status === 'captured'
          ? RazorpayPaymentStatusEnum.CAPTURED
          : paymentEntity.status === 'failed'
          ? RazorpayPaymentStatusEnum.FAILED
          : paymentEntity.status === 'authorized'
          ? RazorpayPaymentStatusEnum.AUTHORIZED
          : RazorpayPaymentStatusEnum.CREATED;

      payment = await RazorPayService.upsertPayment({
        iobRazorpayOrderId: razorpayOrder.id,
        paymentId: paymentEntity.id,
        amount: paymentEntity.amount,
        status: mappedStatus,
        meta: {
          webhookEvent: payload.event,
          createdBy: 'refund_webhook_backfill',
        },
      });
    }

    const refundStatus =
      entity.status === 'processed'
        ? RazorpayRefundStatusEnum.PROCESSED
        : entity.status === 'failed'
        ? RazorpayRefundStatusEnum.FAILED
        : RazorpayRefundStatusEnum.PENDING;

    await IobRazorpayRefund.updateOrCreate(
      { iobRazorpayPaymentId: payment.id },
      {
        refundId: entity.id,
        iobRazorpayOrderId: payment.iobRazorpayOrderId,
        amount: entity.amount,
        status: refundStatus,
        meta: payload,
      },
    );

    await IobRazorpayOrder.query()
      .where('id', payment.iobRazorpayOrderId)
      .update({
        refundStatus:
          refundStatus === RazorpayRefundStatusEnum.PROCESSED
            ? RazorpayOrderRefundStatusEnum.PROCESSED
            : refundStatus === RazorpayRefundStatusEnum.FAILED
            ? RazorpayOrderRefundStatusEnum.FAILED
            : RazorpayOrderRefundStatusEnum.INITIATED,
      });

    if (refundStatus === RazorpayRefundStatusEnum.PROCESSED) {
      await IobRazorpayPayment.updateOneBy(
        { id: payment.id },
        {
          status: RazorpayPaymentStatusEnum.REFUNDED,
        },
      );
    }

    const refundOrder = await IobRazorpayOrder.find(payment.iobRazorpayOrderId);

    await IobRazorpayWebhookLog.updateOneBy(
      { id: webhookLog.id },
      {
        processed: true,
        iobCustomerDetailId: refundOrder?.iobCustomerDetailId ?? null,
        customerId: refundOrder?.customerId ?? null,
        iobRazorpayPaymentId: payment.id,
        iobRazorpayOrderId: payment.iobRazorpayOrderId,
        processedAt: DateTime.local(),
      },
    );

    return true;
  }

  private async processPaymentWebhook(webhookLog: IobRazorpayWebhookLog, payload: PaymentWebhook): Promise<boolean> {
    const entity = payload.payload?.payment?.entity;

    if (!entity?.order_id || !entity?.id) {
      throw new Error('Invalid payment webhook payload');
    }

    const razorpayOrder = await RazorPayService.findOrderByOrderId(entity.order_id);
    if (!razorpayOrder) {
      throw new Error(`Order not found: ${entity.order_id}`);
    }

    const mappedStatus: RazorpayPaymentStatusEnum =
      entity.status === 'captured'
        ? RazorpayPaymentStatusEnum.CAPTURED
        : entity.status === 'failed'
        ? RazorpayPaymentStatusEnum.FAILED
        : RazorpayPaymentStatusEnum.AUTHORIZED;

    if (mappedStatus === RazorpayPaymentStatusEnum.CAPTURED && entity.amount < razorpayOrder.orderAmount) {
      throw new Error(
        `Captured amount less than expected for order ${razorpayOrder.id}: expected ${razorpayOrder.orderAmount}, got ${entity.amount} (payment ${entity.id})`,
      );
    }

    const payment = await RazorPayService.upsertPayment({
      iobRazorpayOrderId: razorpayOrder.id,
      paymentId: entity.id,
      amount: entity.amount,
      status: mappedStatus,
      meta: {
        webhookEvent: payload.event,
        createdBy: 'webhook',
        ...(mappedStatus === RazorpayPaymentStatusEnum.FAILED && entity.error_reason
          ? { errorReason: entity.error_reason }
          : {}),
      },
    });

    // LATE SUCCESS HANDLING (OLD ORDER)
    if (mappedStatus === RazorpayPaymentStatusEnum.CAPTURED) {
      const latestOrder = await IobRazorpayOrder.query()
        .where('iobCustomerDetailId', razorpayOrder.iobCustomerDetailId)
        .orderBy('id', 'desc')
        .first();

      // If NOT latest → refund immediately
      if (latestOrder && latestOrder.id !== razorpayOrder.id) {
        return await this.handleLateSuccessRefund(webhookLog, razorpayOrder, payment);
      }
    }

    const newOrderStatus =
      mappedStatus === RazorpayPaymentStatusEnum.CAPTURED
        ? RazorpayOrderStatusEnum.PAID
        : mappedStatus === RazorpayPaymentStatusEnum.FAILED
        ? RazorpayOrderStatusEnum.FAILED
        : RazorpayOrderStatusEnum.CREATED;

    const [updateRows] = await IobRazorpayOrder.query()
      .where('id', razorpayOrder.id)
      .whereNotIn('orderStatus', [RazorpayOrderStatusEnum.PAID])
      .update({ orderStatus: newOrderStatus });

    if (updateRows > 0) {
      await this.updateIobCustomerStatus(razorpayOrder.iobCustomerDetailId, razorpayOrder.id, mappedStatus);
      if (mappedStatus === RazorpayPaymentStatusEnum.CAPTURED) {
        MonitoringService.logMetric({
          code: MonitoringCode.IOB_PAYMENT_COMPLETED,
          status: 'success',
          attributes: { customerId: razorpayOrder.customerId, orderId: razorpayOrder.orderId },
        });
      }
    }

    await IobRazorpayWebhookLog.updateOneBy(
      { id: webhookLog.id },
      {
        processed: true,
        iobCustomerDetailId: razorpayOrder.iobCustomerDetailId,
        customerId: razorpayOrder.customerId,
        iobRazorpayOrderId: razorpayOrder.id,
        iobRazorpayPaymentId: payment.id,
        processedAt: DateTime.local(),
      },
    );

    return true;
  }

  private async handleLateSuccessRefund(
    webhookLog: IobRazorpayWebhookLog,
    razorpayOrder: IobRazorpayOrder,
    payment: IobRazorpayPayment,
  ): Promise<boolean> {
    if (razorpayOrder.refundStatus === RazorpayOrderRefundStatusEnum.FAILED) {
      // A previous auto-refund attempt for this order already failed.
      // So retry will perform through cron, not refund initiate again.
      await IobRazorpayWebhookLog.updateOneBy(
        { id: webhookLog.id },
        {
          processed: true,
          error: true,
          errorDetails: 'Auto-refund previously failed for this order; needs manual review',
          iobCustomerDetailId: razorpayOrder.iobCustomerDetailId,
          customerId: razorpayOrder.customerId,
          iobRazorpayOrderId: razorpayOrder.id,
          iobRazorpayPaymentId: payment.id,
          processedAt: DateTime.local(),
        },
      );
      return true;
    }

    if (razorpayOrder.refundStatus) {
      // Refund already INITIATED or PROCESSED for this order — nothing more
      await IobRazorpayWebhookLog.updateOneBy(
        { id: webhookLog.id },
        {
          processed: true,
          remark: 'Refund already initiated/processed for this order',
          iobCustomerDetailId: razorpayOrder.iobCustomerDetailId,
          customerId: razorpayOrder.customerId,
          iobRazorpayOrderId: razorpayOrder.id,
          iobRazorpayPaymentId: payment.id,
          processedAt: DateTime.local(),
        },
      );
      return true;
    }

    const [updatedRows] = await IobRazorpayOrder.query()
      .where('id', razorpayOrder.id)
      .whereNull('refundStatus')
      .update({ refundStatus: RazorpayOrderRefundStatusEnum.INITIATED });

    if (updatedRows === 0) {
      // Lost a race with another worker/attempt that just set refundStatus.
      await IobRazorpayWebhookLog.updateOneBy(
        { id: webhookLog.id },
        {
          processed: true,
          remark: 'Refund status changed concurrently; deferring to other attempt',
          iobCustomerDetailId: razorpayOrder.iobCustomerDetailId,
          customerId: razorpayOrder.customerId,
          iobRazorpayOrderId: razorpayOrder.id,
          iobRazorpayPaymentId: payment.id,
          processedAt: DateTime.local(),
        },
      );
      return true;
    }

    try {
      await RazorPayService.createRefund({
        source: razorpayOrder.source,
        paymentId: payment.paymentId,
        customerId: razorpayOrder.customerId,
        iobRazorpayOrderId: razorpayOrder.id,
        iobRazorpayPaymentId: payment.id,
        iobCustomerDetailId: razorpayOrder.iobCustomerDetailId,
        reason: 'Late payment - auto refund (old order)',
      });
    } catch (error) {
      await IobRazorpayOrder.query()
        .where('id', razorpayOrder.id)
        .update({ refundStatus: RazorpayOrderRefundStatusEnum.FAILED });

      const errorMessage = error instanceof Error ? error.message : String(error);
      throw new Error(`Late-success auto-refund failed: ${errorMessage}`);
    }

    await IobRazorpayWebhookLog.updateOneBy(
      { id: webhookLog.id },
      {
        processed: true,
        iobCustomerDetailId: razorpayOrder.iobCustomerDetailId,
        customerId: razorpayOrder.customerId,
        iobRazorpayOrderId: razorpayOrder.id,
        iobRazorpayPaymentId: payment.id,
        processedAt: DateTime.local(),
      },
    );

    return true;
  }

  private async updateIobCustomerStatus(
    iobCustomerDetailId: number,
    orderId: number,
    paymentStatus: RazorpayPaymentStatusEnum,
  ): Promise<void> {
    const iobCustomerDetail = await IobCustomerDetail.find(iobCustomerDetailId);

    if (!iobCustomerDetail) {
      return;
    }

    // Only update customer status if this webhook is for the latest order
    const latestOrder = await IobRazorpayOrder.query()
      .where('iobCustomerDetailId', iobCustomerDetailId)
      .orderBy('id', 'desc')
      .first();

    if (!latestOrder || latestOrder.id !== orderId) {
      return;
    }

    await IobCustomerService.updateIobCustomerPaymentStatus(iobCustomerDetail, paymentStatus, latestOrder.id);
  }

  private isRefundWebhook(payload: RazorpayWebhookPayloadType): payload is RefundWebhook {
    return payload.event.startsWith('refund.');
  }
}

export default new RazorpayWebhookQueue();
