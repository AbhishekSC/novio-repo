export type RazorpayApiConfig = {
  keyId: string;
  keySecret: string;
  webhookSecret: string;
};

export enum RazorpayStepEnum {
  CREATE_ORDER = 'CREATE_ORDER',
  FETCH_PAYMENT = 'FETCH_PAYMENT',
  FETCH_ORDER_PAYMENTS = 'FETCH_ORDER_PAYMENTS',
  CREATE_REFUND = 'CREATE_REFUND',
  FETCH_REFUND = 'FETCH_REFUND',
}

export enum RazorpayCurrencyEnum {
  INR = 'INR',
}

export enum RazorpayRefundSpeedEnum {
  NORMAL = 'normal',
  OPTIMUM = 'optimum',
}

export const RAZORPAY_API_ENDPOINTS = {
  CREATE_ORDER: '/v1/orders',
  FETCH_ORDER_PAYMENTS: '/v1/orders/:id/payments',
  FETCH_PAYMENT: '/v1/payments/:id',
  CREATE_REFUND: '/v1/payments/:id/refund',
  FETCH_REFUND: '/v1/refunds/:id',
} as const;

export const RAZORPAY_API_BASE_URL = 'https://api.razorpay.com';

export type RazorpayErrorResponse = {
  error: {
    code: string;
    description: string;
    source?: string;
    step?: string;
    reason?: string;
    metadata?: Record<string, unknown>;
    field?: string;
  };
};

interface RazorpayPaymentEntity {
  id: string;
  entity: 'payment';
  amount: number;
  currency: string;
  status: 'created' | 'authorized' | 'captured' | 'failed' | 'refunded';
  order_id: string | null;
  method: string;
  captured: boolean;
  amount_refunded: number;
  email: string | null;
  contact: string | null;
  notes: Record<string, string>;
  fee?: number | null;
  tax?: number | null;
  vpa?: string;
  error_code?: string;
  error_reason?: string;
  error_description?: string;
  created_at: number;
}

interface RazorpayRefundEntity {
  id: string;
  entity: 'refund';
  amount: number;
  currency: string;
  payment_id: string;
  status: 'created' | 'processed' | 'failed';
  notes: Record<string, string>;
  speed_processed?: 'normal' | 'optimum';
  error_code?: string;
  error_description?: string;
  created_at: number;
}

export type PaymentEvent = 'payment.authorized' | 'payment.captured' | 'payment.failed';

export type PaymentWebhook = {
  entity: 'event';
  account_id: string;
  event: PaymentEvent;
  contains: string[];
  created_at: number;
  payload: {
    payment: {
      entity: RazorpayPaymentEntity;
    };
  };
};

export type RefundEvent = 'refund.created' | 'refund.processed' | 'refund.failed';

export type RefundWebhook = {
  entity: 'event';
  account_id: string;
  event: RefundEvent;
  contains: string[];
  created_at: number;
  payload: {
    refund: {
      entity: RazorpayRefundEntity;
    };
    payment: {
      entity: RazorpayPaymentEntity;
    };
  };
};

export type RazorpayWebhookPayloadType = PaymentWebhook | RefundWebhook;
