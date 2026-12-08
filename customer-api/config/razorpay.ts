import Env from '@ioc:Adonis/Core/Env';
import { RazorpayApiConfig } from 'App/Libraries/RazorPay/contracts';
import { RazorpayMidSourceEnum } from 'Contracts/enums/Razorpay';

export const razorpayConfig: Record<RazorpayMidSourceEnum, RazorpayApiConfig> = {
  [RazorpayMidSourceEnum.TPV_VERIFICATION]: {
    keyId: Env.get('IOB_RAZORPAY_KEY_ID'),
    keySecret: Env.get('IOB_RAZORPAY_KEY_SECRET'),
    webhookSecret: Env.get('IOB_RAZORPAY_WEBHOOK_SECRET'),
  },
  [RazorpayMidSourceEnum.UPI_INTENT]: {
    keyId: Env.get('IOB_RAZORPAY_UPI_INTENT_KEY_ID'),
    keySecret: Env.get('IOB_RAZORPAY_UPI_INTENT_KEY_SECRET'),
    webhookSecret: Env.get('IOB_RAZORPAY_UPI_INTENT_WEBHOOK_SECRET'),
  },
};

export default razorpayConfig;
