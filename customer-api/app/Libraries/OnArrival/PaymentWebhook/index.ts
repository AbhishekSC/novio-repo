import Base, { HttpMethodEnum } from '../Base';
import { OnArrivalWebhookTypeEnum } from '../contracts';
import Validator from './Validator';
import { EarnedCampaignType } from 'Contracts/types/OnArrival';
import { PaymentGatewayEnum } from 'Contracts/enums/OnArrival';

export type PaymentWebhookRequestDataType = {
  paymentId: string;
  orderId: string;
  amountInCash: number;
  amountInCoins: number;
  totalAmount: number;
  coinRedeemed: number;
  status: string;
  paymentGateway: PaymentGatewayEnum;
  paymentMode?: string;
  userId: string;
  currency: string;
  payedAt?: string;
  createdAt: string;
  gatewayResponseCode?: string;
  utr: string;
  rrn?: string;
  earnedCampaigns?: EarnedCampaignType[];
  failureReason?: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  metadata?: Record<string, any>;
};

export type PaymentWebhookResponseDataType = {
  success?: boolean;
  message?: string;
  webhookId?: string;
  error?: string;
  code?: string;
};

export default class PaymentWebhookApiService extends Base<
  PaymentWebhookRequestDataType,
  PaymentWebhookResponseDataType
> {
  constructor() {
    super(Validator);
  }

  public get httpMethod(): HttpMethodEnum {
    return HttpMethodEnum.POST;
  }

  public get serviceEndpoint(): string {
    return `/api/v1/payment/webhook?type=${OnArrivalWebhookTypeEnum.PAYMENT}&gateway=${this.config.gateway}`;
  }
}
