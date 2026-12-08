import BookingPaymentService, { type InitiatePaymentRequestType } from '#services/booking_payment_service';
import BookingRefundService from '#services/booking_refund_service';
import BookingTransaction from '#models/booking_transaction';
import { PaymentGatewayEnum } from '#contracts/enums/on_arrival';
import AuthorizationException from '#exceptions/authorization_exception';
import UnProcessableException from '#exceptions/un_processable_exception';

// Faithful port of customer-api's app/Services/OnArrival/OnArrivalService.ts —
// ONLY the pure booking-orchestration delegation methods this pass:
// initiatePayment, getPaymentStatus, initiateRefund, getRefundDetails,
// getTransactionStatus. NOT ported (stay customer-api-owned, each for a
// distinct reason):
//  - generateToken/getProfile: need JWT certs (hard-blocked, no certs exist
//    locally) and full Customer entity data (name/email/mobile/DOB/gender)
//    reward-service doesn't own.
//  - getTravelCoinDetails: deeply coupled to ScreenViewService/ComponentDataService/
//    CustomerScreenViewService — screen-rendering domain, not booking domain.
//  - processWebhook/processNotification: need OnArrivalWebhookLog/
//    OnArrivalNotificationLog tables + their processing queues ported first.
//  - getAirpayTransactionDetails: genuinely payment-gateway domain (already
//    decided to stay in customer-api).
// Also NOT ported: getPaymentStatus's "refresh order confirmation from
// gateway if RRN missing" step (PayuService/AirpayService direct calls) —
// gateway domain; the payment_transaction_cache sync fix already covers the
// common case, this was only a rare-edge-case refresh.
class OnArrivalService {
  public async initiatePayment(request: InitiatePaymentRequestType): Promise<ReturnType<typeof BookingPaymentService.initiatePayment>> {
    return BookingPaymentService.initiatePayment(request);
  }

  public async getPaymentStatus(paymentId: number): Promise<Record<string, any>> {
    return BookingPaymentService.getPaymentStatus(paymentId);
  }

  public async initiateRefund(data: {
    paymentId: number;
    amountInCash: number;
    amountInCoins?: number;
    coinsToRefund?: number;
    refundReference: string;
    refundReason?: string;
    metaInfo?: Record<string, unknown>;
    customerId: number;
    idempotencyKey?: string;
  }): Promise<Record<string, any>> {
    if (!data.idempotencyKey) {
      throw new AuthorizationException('Idempotency-Key header is required');
    }

    const refund = await BookingRefundService.initiateRefund({
      bookingTransactionId: data.paymentId,
      cashRefund: data.amountInCash,
      coinsRefund: data.coinsToRefund || 0,
      amountInCoins: data.amountInCoins,
      refundReference: data.refundReference,
      refundReason: data.refundReason,
      idempotencyKey: data.idempotencyKey,
      customerId: data.customerId,
    });

    // Matches OnArrivalService.initiateRefund's original response shape
    // exactly — refundGateway was resolved from the booking's payment
    // transaction there too, not returned by BookingRefundService.initiateRefund
    // itself.
    const bookingTransaction = await BookingTransaction.query()
      .where('id', data.paymentId)
      .preload('paymentTransaction')
      .first();
    const refundGateway =
      (bookingTransaction?.paymentTransaction?.paymentGateway as PaymentGatewayEnum) ?? PaymentGatewayEnum.AIRPAY;

    return {
      refundId: refund.refundReference,
      paymentId: refund.bookingTransactionId,
      refundAmount: refund.refundAmount,
      cashRefunded: refund.cashRefund,
      coinsRefunded: refund.coinsRefund,
      status: refund.refundStatus,
      refundGateway,
      rrn: refund.rrn,
      utr: refund.utr,
      initiatedAt: refund.initiatedAt,
      processedAt: refund.processedAt,
      completedAt: refund.completedAt,
      metadata: { ...refund.metadata, ...data.metaInfo },
    };
  }

  public async getRefundDetails(paymentId: number, refundId: string): Promise<Record<string, any>> {
    const refund = await BookingRefundService.getRefundByRefundId(paymentId, refundId);
    if (!refund) {
      throw new UnProcessableException('Refund not found');
    }
    return refund;
  }

  public async getTransactionStatus(transactionId: number): Promise<Record<string, any>> {
    return BookingPaymentService.getTransactionStatus(transactionId);
  }
}

export default new OnArrivalService();
