import { BelongsTo, belongsTo, column } from '@ioc:Adonis/Lucid/Orm';
import { DateTime } from 'luxon';
import BaseNumberIdModel from './BaseNumberIdModel';
import BookingTransaction from './BookingTransaction';
import PaymentTransaction from './PaymentTransaction';
import { PaymentGatewayEnum } from 'Contracts/enums/OnArrival';

export enum PaymentRefundStatusEnum {
  PENDING = 'PENDING',
  REFUND_REQUESTED = 'REFUND_REQUESTED',
  SUCCESS = 'SUCCESS',
  FAILED = 'FAILED',
  WEBHOOK_TIMEOUT = 'WEBHOOK_TIMEOUT',
}

export type PaymentRefundRequestLogMetaType = {
  paymentGatewayApiResponse?: {
    isRefundSuccess?: boolean;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    [key: string]: any;
  };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  paymentGatewayWebhookResponse?: any;
  errorDetails?: string;
  retryCount?: number;
  retryHistory?: Array<{
    attemptedAt: string;
    error: string;
  }>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [key: string]: any;
};

export default class PaymentRefundRequestLog extends BaseNumberIdModel {
  public static table = 'tbl_payment_refund_request_logs';

  @column()
  public customerId: number;

  @column()
  public bookingTransactionId: number;

  @column()
  public transactionId: number;

  @column()
  public paymentGateway: PaymentGatewayEnum;

  @column()
  public refundReference: string;

  @column()
  public requestedAmount: number;

  @column()
  public paymentGatewayRefundId: string;

  @column()
  public status: PaymentRefundStatusEnum;

  @column.dateTime()
  public requestInitiatedAt: DateTime;

  @column.dateTime()
  public apiCalledAt: DateTime;

  @column.dateTime()
  public webhookReceivedAt: DateTime;

  @column()
  public meta: PaymentRefundRequestLogMetaType;

  @column()
  public error: boolean;

  @column.dateTime()
  public errorAt: DateTime | null;

  @column()
  public errorDetails: string | null;

  @column()
  public retryCount: number;

  @belongsTo(() => BookingTransaction)
  public bookingTransaction: BelongsTo<typeof BookingTransaction>;

  @belongsTo(() => PaymentTransaction, { foreignKey: 'transactionId' })
  public paymentTransaction: BelongsTo<typeof PaymentTransaction>;
}
