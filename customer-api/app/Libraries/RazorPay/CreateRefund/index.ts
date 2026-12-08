import Base from '../Base';
import { HttpMethodEnum } from 'Contracts/enums/Core';
import Validator from './Validator';
import { RAZORPAY_API_ENDPOINTS, RazorpayErrorResponse, RazorpayRefundSpeedEnum } from '../contracts';
import { RazorpayMidSourceEnum } from 'Contracts/enums/Razorpay';

export type CreateRefundRequestDataType = {
  paymentId: string;
  amount?: number; //full refund if not specified
  speed?: RazorpayRefundSpeedEnum;
  notes?: Record<string, string | number>;
  receipt?: string;
};

type CreateRefundApiRequestDataType = {
  payment_id: string;
  amount?: number;
  speed?: string;
  notes?: Record<string, string | number>;
  receipt?: string;
};

type CreateRefundApiResponseDataType = {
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

export type CreateRefundResponseDataType = {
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

export default class CreateRefundApiService extends Base<
  CreateRefundRequestDataType,
  CreateRefundApiRequestDataType,
  CreateRefundApiResponseDataType,
  CreateRefundResponseDataType
> {
  private paymentId = '';

  constructor(source: RazorpayMidSourceEnum) {
    super(source, Validator);
  }

  public get httpMethod(): HttpMethodEnum {
    return HttpMethodEnum.POST;
  }

  public get apiEndpoint(): string {
    return RAZORPAY_API_ENDPOINTS.CREATE_REFUND.replace(':id', this.paymentId);
  }

  public get defaultRequestData(): Partial<CreateRefundRequestDataType> {
    return {};
  }

  public requestKeyMap(): Record<keyof CreateRefundRequestDataType, keyof CreateRefundApiRequestDataType> {
    return {
      paymentId: 'payment_id',
      amount: 'amount',
      speed: 'speed',
      notes: 'notes',
      receipt: 'receipt',
    };
  }

  public processRequestBeforeQuery(data: Partial<CreateRefundApiRequestDataType>): Record<string, unknown> {
    this.paymentId = data.payment_id || '';

    // Remove payment_id from body as it's in URL and keep only refund params
    const bodyData = {
      ...(data.amount !== undefined && { amount: data.amount }),
      ...(data.speed && { speed: data.speed }),
      ...(data.notes && { notes: data.notes }),
      ...(data.receipt && { receipt: data.receipt }),
    };

    return bodyData;
  }

  public responseKeyMap(): Record<keyof CreateRefundApiResponseDataType, keyof CreateRefundResponseDataType> {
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
