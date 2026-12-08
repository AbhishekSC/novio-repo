import Base from '../Base';
import { HttpMethodEnum } from 'Contracts/enums/Core';
import Validator from './Validator';
import { RAZORPAY_API_ENDPOINTS, RazorpayErrorResponse } from '../contracts';
import { RazorpayMidSourceEnum } from 'Contracts/enums/Razorpay';

export type FetchRefundRequestDataType = {
  refundId: string;
};

type FetchRefundApiRequestDataType = {
  refund_id: string;
};

type FetchRefundApiResponseDataType = {
  id?: string;
  entity?: string;
  amount?: number;
  currency?: string;
  payment_id?: string;
  notes?: Record<string, string | number>;
  receipt?: string;
  acquirer_data?: {
    arn?: string;
  };
  created_at?: number;
  batch_id?: string;
  status?: string;
  speed_processed?: string;
  speed_requested?: string;
  error?: {
    code: string;
    description: string;
    source?: string;
    step?: string;
    reason?: string;
    metadata?: Record<string, unknown>;
    field?: string;
  };
};

export type FetchRefundResponseDataType = {
  id?: string;
  entity?: string;
  amount?: number;
  currency?: string;
  paymentId?: string;
  notes?: Record<string, string | number>;
  receipt?: string;
  acquirerData?: {
    arn?: string;
  };
  createdAt?: number;
  batchId?: string;
  status?: string;
  speedProcessed?: string;
  speedRequested?: string;
  error?: RazorpayErrorResponse['error'];
};

export default class FetchRefundApiService extends Base<
  FetchRefundRequestDataType,
  FetchRefundApiRequestDataType,
  FetchRefundApiResponseDataType,
  FetchRefundResponseDataType
> {
  private refundId = '';

  constructor(source: RazorpayMidSourceEnum) {
    super(source, Validator);
  }

  public get httpMethod(): HttpMethodEnum {
    return HttpMethodEnum.GET;
  }

  public get apiEndpoint(): string {
    return RAZORPAY_API_ENDPOINTS.FETCH_REFUND.replace(':id', this.refundId);
  }

  public get defaultRequestData(): Partial<FetchRefundRequestDataType> {
    return {};
  }

  public requestKeyMap(): Record<keyof FetchRefundRequestDataType, keyof FetchRefundApiRequestDataType> {
    return {
      refundId: 'refund_id',
    };
  }

  public processRequestBeforeQuery(data: Partial<FetchRefundApiRequestDataType>): Record<string, unknown> {
    this.refundId = data.refund_id || '';
    // For GET request to fetch refund, we don't send body params
    return {};
  }

  public responseKeyMap(): Record<keyof FetchRefundApiResponseDataType, keyof FetchRefundResponseDataType> {
    return {
      id: 'id',
      entity: 'entity',
      amount: 'amount',
      currency: 'currency',
      payment_id: 'paymentId',
      notes: 'notes',
      receipt: 'receipt',
      acquirer_data: 'acquirerData',
      created_at: 'createdAt',
      batch_id: 'batchId',
      status: 'status',
      speed_processed: 'speedProcessed',
      speed_requested: 'speedRequested',
      error: 'error',
    };
  }
}
