import type { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import RewardsService from 'App/Services/RewardsService';
import { ModelAttributes } from '@ioc:Adonis/Lucid/Orm';
import VoucherMaster from 'App/Models/VoucherMaster';

// Incoming call from novio-reward-service -> customer-api: reward-service now
// owns voucher-purchase orchestration (voucher resolution + the coin hold),
// but Payment (Airpay/PayU) stays owned here, so it calls this endpoint for
// just that piece — same bridge-call shape as RewardServiceVoucherRefundController.
export default class RewardServicePaymentInitiateController {
  public async initiate({ request }: HttpContextContract): Promise<unknown> {
    const data = request.all() as {
      customerId: number;
      voucher: ModelAttributes<VoucherMaster>;
      rewardsTransactionId: number;
      appVersion?: string;
    };
    return RewardsService.initiateRewardServicePayment(data);
  }
}
