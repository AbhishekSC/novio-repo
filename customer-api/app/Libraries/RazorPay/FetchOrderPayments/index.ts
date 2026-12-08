import Base from '../Base';
import { HttpMethodEnum } from 'Contracts/enums/Core';
import Validator from './Validator';
import { RAZORPAY_API_ENDPOINTS, RazorpayErrorResponse } from '../contracts';
import { RazorpayMidSourceEnum } from 'Contracts/enums/Razorpay';

export type FetchOrderPaymentsRequestDataType = {
  orderId: string;
};

type FetchOrderPaymentsApiRequestDataType = {
  order_id: string;
};

type OrderPaymentItemApiType = {
  id: string;
  entity: string;
  amount: number;
  currency: string;
  status: string;
  order_id: string;
  invoice_id?: string;
  international: boolean;
  method: string;
  amount_refunded: number;
  refund_status?: string;
  captured: boolean;
  description?: string;
  card_id?: string;
  bank?: string;
  wallet?: string;
  vpa?: string;
  email: string;
  contact: string;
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
  created_at: number;
};

type FetchOrderPaymentsApiResponseDataType = {
  entity?: string;
  count?: number;
  items?: OrderPaymentItemApiType[];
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

export type OrderPaymentItemType = {
  id: string;
  entity: string;
  amount: number;
  currency: string;
  status: string;
  orderId: string;
  invoiceId?: string;
  international: boolean;
  method: string;
  amountRefunded: number;
  refundStatus?: string;
  captured: boolean;
  description?: string;
  cardId?: string;
  bank?: string;
  wallet?: string;
  vpa?: string;
  email: string;
  contact: string;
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
  createdAt: number;
};

export type FetchOrderPaymentsResponseDataType = {
  entity?: string;
  count?: number;
  items?: OrderPaymentItemType[];
  error?: RazorpayErrorResponse['error'];
};

export default class FetchOrderPaymentsApiService extends Base<
  FetchOrderPaymentsRequestDataType,
  FetchOrderPaymentsApiRequestDataType,
  FetchOrderPaymentsApiResponseDataType,
  FetchOrderPaymentsResponseDataType
> {
  private orderId = '';

  constructor(source: RazorpayMidSourceEnum) {
    super(source, Validator);
  }

  public get httpMethod(): HttpMethodEnum {
    return HttpMethodEnum.GET;
  }

  public get apiEndpoint(): string {
    return RAZORPAY_API_ENDPOINTS.FETCH_ORDER_PAYMENTS.replace(':id', this.orderId);
  }

  public get defaultRequestData(): Partial<FetchOrderPaymentsRequestDataType> {
    return {};
  }

  public requestKeyMap(): Record<keyof FetchOrderPaymentsRequestDataType, keyof FetchOrderPaymentsApiRequestDataType> {
    return {
      orderId: 'order_id',
    };
  }

  public processRequestBeforeQuery(data: Partial<FetchOrderPaymentsApiRequestDataType>): Record<string, unknown> {
    this.orderId = data.order_id || '';
    // GET request — no body params
    return {};
  }

  public responseKeyMap(): Record<
    keyof FetchOrderPaymentsApiResponseDataType,
    keyof FetchOrderPaymentsResponseDataType
  > {
    return {
      entity: 'entity',
      count: 'count',
      items: 'items',
      error: 'error',
    };
  }

  public processResponseAfterTranspose(
    data: Partial<FetchOrderPaymentsResponseDataType>,
  ): Partial<FetchOrderPaymentsResponseDataType> {
    // If error response, return as-is (already handled by Base class)
    if (data.error) {
      return data;
    }

    // Process success response
    if (Array.isArray(data.items)) {
      data.items = data.items.map((item) => {
        const raw = item as unknown as OrderPaymentItemApiType;
        const mapped: OrderPaymentItemType = {
          id: raw.id,
          entity: raw.entity,
          amount: raw.amount,
          currency: raw.currency,
          status: raw.status,
          orderId: raw.order_id,
          invoiceId: raw.invoice_id,
          international: raw.international,
          method: raw.method,
          amountRefunded: raw.amount_refunded,
          refundStatus: raw.refund_status,
          captured: raw.captured,
          description: raw.description,
          cardId: raw.card_id,
          bank: raw.bank,
          wallet: raw.wallet,
          vpa: raw.vpa,
          email: raw.email,
          contact: raw.contact,
          fee: raw.fee,
          tax: raw.tax,
          errorCode: raw.error_code,
          errorDescription: raw.error_description,
          errorSource: raw.error_source,
          errorStep: raw.error_step,
          errorReason: raw.error_reason,
          acquirerData: raw.acquirer_data
            ? {
                bankTransactionId: raw.acquirer_data.bank_transaction_id,
                authCode: raw.acquirer_data.auth_code,
                rrn: raw.acquirer_data.rrn,
              }
            : undefined,
          createdAt: raw.created_at,
        };
        return mapped;
      });
    }
    return data;
  }
}
