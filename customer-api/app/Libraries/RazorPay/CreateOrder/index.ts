import Base from '../Base';
import { HttpMethodEnum } from 'Contracts/enums/Core';
import Validator from './Validator';
import { RAZORPAY_API_ENDPOINTS, RazorpayCurrencyEnum, RazorpayErrorResponse } from '../contracts';
import { RazorpayMidSourceEnum } from 'Contracts/enums/Razorpay';

export type CreateOrderRequestDataType = {
  amount: number;
  currency?: string;
  receipt: string;
  notes?: Record<string, string | number>;
  bankAccount?: {
    accountNumber: string;
    ifscCode: string;
    name: string;
  };
};

type CreateOrderApiRequestDataType = {
  amount: number;
  currency: string;
  receipt: string;
  notes?: Record<string, string | number>;
  bank_account?: {
    account_number: string;
    ifsc: string;
    name: string;
  };
};

type CreateOrderApiResponseDataType = {
  id?: string;
  entity?: string;
  amount?: number;
  amount_paid?: number;
  amount_due?: number;
  currency?: string;
  receipt?: string;
  offer_id?: string;
  status?: string;
  attempts?: number;
  notes?: Record<string, string | number>;
  created_at?: number;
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

export type CreateOrderResponseDataType = {
  id?: string;
  entity?: string;
  amount?: number;
  amountPaid?: number;
  amountDue?: number;
  currency?: string;
  receipt?: string;
  offerId?: string;
  status?: string;
  attempts?: number;
  notes?: Record<string, string | number>;
  createdAt?: number;
  error?: RazorpayErrorResponse['error'];
};

export default class CreateOrderApiService extends Base<
  CreateOrderRequestDataType,
  CreateOrderApiRequestDataType,
  CreateOrderApiResponseDataType,
  CreateOrderResponseDataType
> {
  constructor(source: RazorpayMidSourceEnum) {
    super(source, Validator);
  }

  public get httpMethod(): HttpMethodEnum {
    return HttpMethodEnum.POST;
  }

  public get apiEndpoint(): string {
    return RAZORPAY_API_ENDPOINTS.CREATE_ORDER;
  }

  public get defaultRequestData(): Partial<CreateOrderRequestDataType> {
    return {
      currency: RazorpayCurrencyEnum.INR,
    };
  }

  public requestKeyMap(): Record<keyof CreateOrderRequestDataType, keyof CreateOrderApiRequestDataType> {
    return {
      amount: 'amount',
      currency: 'currency',
      receipt: 'receipt',
      notes: 'notes',
      bankAccount: 'bank_account',
    };
  }

  public processRequestBeforeQuery(data: Partial<CreateOrderApiRequestDataType>): Record<string, unknown> {
    if (data.bank_account) {
      const bankAccount = data.bank_account as Record<string, string>;
      data.bank_account = {
        account_number: bankAccount.accountNumber || bankAccount.account_number,
        ifsc: bankAccount.ifscCode || bankAccount.ifsc,
        name: bankAccount.name,
      };
    }
    return data;
  }

  public responseKeyMap(): Record<keyof CreateOrderApiResponseDataType, keyof CreateOrderResponseDataType> {
    return {
      id: 'id',
      entity: 'entity',
      amount: 'amount',
      amount_paid: 'amountPaid',
      amount_due: 'amountDue',
      currency: 'currency',
      receipt: 'receipt',
      offer_id: 'offerId',
      status: 'status',
      attempts: 'attempts',
      notes: 'notes',
      created_at: 'createdAt',
      error: 'error',
    };
  }
}
