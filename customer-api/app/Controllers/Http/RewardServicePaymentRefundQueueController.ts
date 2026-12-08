import type { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import PaymentRefundQueue from 'App/Queues/PaymentRefundQueue';
import { PaymentGatewayEnum } from 'Contracts/enums/OnArrival';

// Bridge for novio-reward-service's OnArrival booking-refund orchestration to
// trigger the real cash refund (queued Kafka job -> Airpay/PayU refund API
// call) — that gateway-execution plumbing stays owned by customer-api, same
// reasoning as /reward-service/v1/payment/initiate.
export default class RewardServicePaymentRefundQueueController {
  public async send({ request, response }: HttpContextContract): Promise<void> {
    const data = request.all() as {
      customerId: number;
      bookingTransactionId: number;
      transactionId: number;
      refundReference: string;
      requestedAmount: number;
      paymentGateway?: PaymentGatewayEnum;
    };

    const paymentRefundRequestLogId = await PaymentRefundQueue.send(data);

    response.status(200).send({ paymentRefundRequestLogId });
  }
}
