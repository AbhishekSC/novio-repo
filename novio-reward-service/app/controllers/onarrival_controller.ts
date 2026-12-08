import { type HttpContext } from '@adonisjs/core/http';
import vine from '@vinejs/vine';
import OnArrivalService from '#services/onarrival_service';
import OnArrivalWebhookService from '#services/onarrival_webhook_service';
import OnArrivalNotificationService from '#services/onarrival_notification_service';
import BookingTransaction from '#models/booking_transaction';
import NoDataFoundException from '#exceptions/no_data_found_exception';
import UnProcessableException from '#exceptions/un_processable_exception';
import AuthorizationException from '#exceptions/authorization_exception';

// Faithful port of customer-api's OnArrivalController. payment/init migrated
// separately (JWT-gated, see onarrival_jwt_service.ts). handleWebhook/
// handleNotification migrated here with the booking orchestration they
// drive, closing the split-brain gap where OnArrival's booking-confirmation
// webhook was still looking up bookings in customer-api's now-orphaned table.
export default class OnArrivalController {
  public async getPaymentStatus({ request, response }: HttpContext): Promise<void> {
    const { paymentId } = await vine
      .compile(vine.object({ paymentId: vine.number() }))
      .validate({ paymentId: Number(request.qs().paymentId ?? request.all().paymentId) });

    const status = await OnArrivalService.getPaymentStatus(paymentId);
    response.status(200).send(status);
  }

  public async getRefundDetails({ request, response }: HttpContext): Promise<void> {
    const { paymentId, refundId } = await vine
      .compile(vine.object({ paymentId: vine.number(), refundId: vine.string() }))
      .validate({
        paymentId: Number(request.qs().paymentId ?? request.all().paymentId),
        refundId: request.qs().refundId ?? request.all().refundId,
      });

    const refund = await OnArrivalService.getRefundDetails(paymentId, refundId);
    response.status(200).send(refund);
  }

  public async initiateRefund({ request, response }: HttpContext): Promise<void> {
    const idempotencyKey = request.header('Idempotency-Key') || request.header('idempotency-key');

    const body = await vine
      .compile(
        vine.object({
          paymentId: vine.number(),
          amountInCash: vine.number().min(0),
          amountInCoins: vine.number().min(0),
          coinsToRefund: vine.number().min(0).optional(),
          refundReference: vine.string(),
          refundReason: vine.string().optional(),
          metaInfo: vine.any().optional(),
        }),
      )
      .validate(request.body());

    const bookingTransaction = await BookingTransaction.find(body.paymentId);
    if (!bookingTransaction) {
      throw new NoDataFoundException('Booking transaction not found');
    }

    if (body.amountInCoins > bookingTransaction.coinsRedeemedValue) {
      throw new UnProcessableException(
        `amountInCoins (${body.amountInCoins}) exceeds booking's redeemed coin value (${bookingTransaction.coinsRedeemedValue})`,
      );
    }

    const coinsToRefund = body.coinsToRefund ?? body.amountInCoins;

    const result = await OnArrivalService.initiateRefund({
      ...body,
      coinsToRefund,
      customerId: bookingTransaction.customerId,
      idempotencyKey,
    });
    response.status(200).send(result);
  }

  public async initiatePayment(ctx: HttpContext): Promise<void> {
    const { request, response } = ctx;
    if (!ctx.onArrivalCustomerId) {
      throw new AuthorizationException('Authorization token required');
    }

    const body = await vine
      .compile(
        vine.object({
          amountInCash: vine.number().min(0),
          amountInCoins: vine.number().min(0),
          coinsRedeemed: vine.number().min(0),
          totalAmount: vine.number().min(0),
          orderId: vine.string(),
          timeoutInSeconds: vine.number().min(1),
          userId: vine.string(),
          transactionId: vine.string(),
          dateOfTravel: vine.string(),
          metaInfo: vine.any().optional(),
        }),
      )
      .validate(request.body());

    const result = await OnArrivalService.initiatePayment({
      customerId: ctx.onArrivalCustomerId,
      ...body,
    });
    response.status(200).send(result);
  }

  public async getTransactionStatus({ request, response }: HttpContext): Promise<void> {
    // Matches the original PaymentGateway.getTransactionId(body) resolution —
    // accepts either field name, preferring transactionId.
    const body = request.body();
    const rawTransactionId = body.transactionId ?? body.airpayTransactionId;
    const { transactionId } = await vine
      .compile(vine.object({ transactionId: vine.number() }))
      .validate({ transactionId: Number(rawTransactionId) });

    const result = await OnArrivalService.getTransactionStatus(transactionId);
    response.status(200).send(result);
  }

  public async handleWebhook({ request, response }: HttpContext): Promise<void> {
    const result = await OnArrivalWebhookService.receiveWebhook(request.body());
    response.status(200).send(result);
  }

  public async handleNotification({ request, response }: HttpContext): Promise<void> {
    const result = await OnArrivalNotificationService.receiveNotification(request.body());
    response.status(200).send(result);
  }
}
