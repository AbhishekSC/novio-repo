import Base from '../Base';
import { HttpMethodEnum } from 'Contracts/enums/Core';
import Validator from './Validator';
import { RAZORPAY_API_ENDPOINTS, RazorpayErrorResponse } from '../contracts';
import { RazorpayMidSourceEnum } from 'Contracts/enums/Razorpay';

export type FetchPaymentRequestDataType = {
  paymentId: string;
};

type FetchPaymentApiRequestDataType = {
  payment_id: string;
};

type FetchPaymentApiResponseDataType = {
  id?: string;
  entity?: string;
  amount?: number;
  currency?: string;
  status?: string;
  order_id?: string;
  invoice_id?: string;
  international?: boolean;
  method?: string;
  amount_refunded?: number;
  refund_status?: string;
  captured?: boolean;
  description?: string;
  card_id?: string;
  bank?: string;
  wallet?: string;
  vpa?: string;
  email?: string;
  contact?: string;
  fee?: number;
  tax?: number;
  error_code?: string;
  error_description?: string;
  error_source?: string;
  error_step?: string;
  error_reason?: string;
  acquirer_data?: {
    bank_transaction_id?: string;
    auth_code?: string;
    rrn?: string;
  };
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

export type FetchPaymentResponseDataType = {
  id?: string;
  entity?: string;
  amount?: number;
  currency?: string;
  status?: string;
  orderId?: string;
  invoiceId?: string;
  international?: boolean;
  method?: string;
  amountRefunded?: number;
  refundStatus?: string;
  captured?: boolean;
  description?: string;
  cardId?: string;
  bank?: string;
  wallet?: string;
  vpa?: string;
  email?: string;
  contact?: string;
  fee?: number;
  tax?: number;
  errorCode?: string;
  errorDescription?: string;
  errorSource?: string;
  errorStep?: string;
  errorReason?: string;
  acquirerData?: {
    bankTransactionId?: string;
    authCode?: string;
    rrn?: string;
  };
  createdAt?: number;
  error?: RazorpayErrorResponse['error'] | Record<string, unknown>;
};

export default class FetchPaymentApiService extends Base<
  FetchPaymentRequestDataType,
  FetchPaymentApiRequestDataType,
  FetchPaymentApiResponseDataType,
  FetchPaymentResponseDataType
> {
  private paymentId = '';

  constructor(source: RazorpayMidSourceEnum) {
    super(source, Validator);
  }

  public get httpMethod(): HttpMethodEnum {
    return HttpMethodEnum.GET;
  }

  public get apiEndpoint(): string {
    return RAZORPAY_API_ENDPOINTS.FETCH_PAYMENT.replace(':id', this.paymentId);
  }

  public get defaultRequestData(): Partial<FetchPaymentRequestDataType> {
    return {};
  }

  public requestKeyMap(): Record<keyof FetchPaymentRequestDataType, keyof FetchPaymentApiRequestDataType> {
    return {
      paymentId: 'payment_id',
    };
  }

  public processRequestBeforeQuery(data: Partial<FetchPaymentApiRequestDataType>): Record<string, unknown> {
    this.paymentId = data.payment_id || '';
    // For GET request to fetch payment, we don't send body params
    return {};
  }

  public responseKeyMap(): Record<keyof FetchPaymentApiResponseDataType, keyof FetchPaymentResponseDataType> {
    return {
      id: 'id',
      entity: 'entity',
      amount: 'amount',
      currency: 'currency',
      status: 'status',
      order_id: 'orderId',
      invoice_id: 'invoiceId',
      international: 'international',
      method: 'method',
      amount_refunded: 'amountRefunded',
      refund_status: 'refundStatus',
      captured: 'captured',
      description: 'description',
      card_id: 'cardId',
      bank: 'bank',
      wallet: 'wallet',
      vpa: 'vpa',
      email: 'email',
      contact: 'contact',
      fee: 'fee',
      tax: 'tax',
      error_code: 'errorCode',
      error_description: 'errorDescription',
      error_source: 'errorSource',
      error_step: 'errorStep',
      error_reason: 'errorReason',
      acquirer_data: 'acquirerData',
      created_at: 'createdAt',
      error: 'error',
    };
  }

  public processResponseAfterTranspose(
    data: Partial<FetchPaymentResponseDataType>,
  ): Partial<FetchPaymentResponseDataType> {
    // If error response, return as-is (already handled by Base class)
    if (data.error && typeof data.error === 'object' && 'code' in data.error) {
      return data;
    }

    // Transform acquirer_data keys if present
    if (data.acquirerData && typeof data.acquirerData === 'object') {
      const acquirerData = data.acquirerData as Record<string, unknown>;
      data.acquirerData = {
        bankTransactionId: acquirerData.bank_transaction_id as string | undefined,
        authCode: acquirerData.auth_code as string | undefined,
        rrn: acquirerData.rrn as string | undefined,
      };
    }
    return data;
  }
}
