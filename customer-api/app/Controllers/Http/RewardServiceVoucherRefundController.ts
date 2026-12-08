import type { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import RewardsService from 'App/Services/RewardsService';

// First incoming call from novio-reward-service -> customer-api: the
// assignment worker (now living entirely in reward-service) asks customer-api
// to execute the actual payment-gateway refund when voucher fulfillment
// fails, since Payment (Airpay/PayU) stays owned here. Reward-service still
// owns updating its own CustomerReward/RewardsAssignmentQueueLog rows itself
// once this call returns — this endpoint only does the Payment-domain half
// of what used to be RewardsService.initiateRewardsTransactionRefund.
export default class RewardServiceVoucherRefundController {
  public async initiate({ request }: HttpContextContract): Promise<unknown> {
    const data = request.all() as {
      customerId: number;
      transactionId?: number;
      orderId?: string;
      refundReason?: string;
    };
    return RewardsService.initiateRewardServicePaymentRefund(data);
  }
}
