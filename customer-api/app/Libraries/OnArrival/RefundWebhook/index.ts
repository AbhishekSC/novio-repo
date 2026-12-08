import Base, { HttpMethodEnum } from '../Base';
import { OnArrivalWebhookTypeEnum } from '../contracts';
import Validator from './Validator';
import { PaymentGatewayEnum } from 'Contracts/enums/OnArrival';

export type RefundWebhookRequestDataType = {
  refundId: string;
  paymentId: string;
  status: string;
  refundAmount: number;
  cashRefunded: number;
  coinsRefunded: number;
  coinsRefundedValue: number;
  refundGateway: PaymentGatewayEnum;
  isPartialRefund: boolean;
  createdAt: string;
  refundedAt?: string;
  completedAt?: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  metadata?: Record<string, any>;
};

export type RefundWebhookResponseDataType = {
  success?: boolean;
  message?: string;
  webhookId?: string;
  error?: string;
  code?: string;
};

export default class RefundWebhookApiService extends Base<RefundWebhookRequestDataType, RefundWebhookResponseDataType> {
  constructor() {
    super(Validator);
  }

  public get httpMethod(): HttpMethodEnum {
    return HttpMethodEnum.POST;
  }

  public get serviceEndpoint(): string {
    return `/api/v1/payment/webhook?type=${OnArrivalWebhookTypeEnum.REFUND}&gateway=${this.config.gateway}`;
  }
}
