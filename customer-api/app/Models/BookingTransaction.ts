import { BelongsTo, HasMany, belongsTo, column, hasMany } from '@ioc:Adonis/Lucid/Orm';
import { DateTime } from 'luxon';
import BaseNumberIdModel from './BaseNumberIdModel';
import Customer from './Customer';
import PaymentTransaction from './PaymentTransaction';
import BookingTransactionTimeline from './BookingTransactionTimeline';
import { RefundTypeEnum, PaymentGatewayEnum } from 'Contracts/enums/OnArrival';
import { OnArrivalFlightDataType, SelectedCampaignsType, OrderAmountType } from 'Contracts/types/OnArrival';
import { PaymentRefundStatusEnum } from './PaymentRefundRequestLog';

export enum BookingTransactionStatusEnum {
  INITIATED = 'INITIATED',
  PAYMENT_SUCCESS = 'PAYMENT_SUCCESS', // Payment successful, awaiting booking confirmation
  SUCCESS = 'SUCCESS', // Booking confirmed by OnArrival
  FAILED = 'FAILED',
  REFUND_INITIATED = 'REFUND_INITIATED',
  REFUNDED = 'REFUNDED',
  CANCELLED = 'CANCELLED',
  IN_PROGRESS = 'IN_PROGRESS',
}

export enum BookingStatusEnum {
  PENDING = 'PENDING',
  PAYMENT_SUCCESS = 'PAYMENT_SUCCESS', // Payment successful, awaiting booking confirmation from OnArrival
  CONFIRMED = 'CONFIRMED',
  CANCELLED = 'CANCELLED',
}

export enum CoinsEarnedStatusEnum {
  PENDING = 'PENDING', // Waiting for fulfillment date to pass
  // Forwarded to reward-service's EARN_CREDIT pipeline, not yet confirmed —
  // a successful Kafka publish only means it was received, not credited.
  // Moves to CREDITED (success) or back to PENDING (failure, retried by the
  // next onarrival:process-fulfillment-coins run) once EarnAckConsumerHandler
  // hears the real outcome back.
  AWAITING_REWARD_SERVICE_ACK = 'AWAITING_REWARD_SERVICE_ACK',
  CREDITED = 'CREDITED', // Coins credited successfully
  INELIGIBLE = 'INELIGIBLE', // Full refund or cancelled
}

export enum PaymentCancellationTypeEnum {
  PAYMENT_TIMEOUT = 'PAYMENT_TIMEOUT',
}

export type EarnedCampaignMetaType = {
  type: string;
  offerType: string;
  campaignName: string;
  displayMessage: string;
  percentagePerBooking?: number;
  strikeOffPercentagePerBooking?: number;
  amountPerBooking?: number;
  strikeOffAmountPerBooking?: number;
  isVisible: boolean;
  order: number;
};

export type BookingTransactionMetaType = {
  onArrivalOrderId?: string;
  onArrivalTransactionId?: string;
  onArrivalBookingReference?: string;
  transactionId?: number;
  rewardsTransactionId?: number;
  utr?: string;
  paymentSuccessAt?: string;
  paymentFailedAt?: string;
  paymentCancelledAt?: string;
  paymentTimeoutAt?: string;
  paymentCancellationType?: PaymentCancellationTypeEnum;
  failureReason?: string;
  timeoutReason?: string;
  dateOfTravel?: string;
  timeoutInSeconds?: number;
  bookingConfirmedAt?: string;
  bookingCancelledAt?: string;
  cancellationReason?: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  paymentGatewayMetaInfo?: Record<string, any>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  paymentInitiationData?: Record<string, any>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  convenienceFeeConfig?: Record<string, any>;
  selectedCampaigns?: SelectedCampaignsType;
  orderAmount?: OrderAmountType;
  earnedCampaigns?: EarnedCampaignMetaType[];
  appliedCampaigns?: EarnedCampaignMetaType[];
  coinbackIneligibleReason?: string;
  deviceId?: string;
  ipAddress?: string;
  userAgent?: string;

  refundDetails?: Array<{
    refundType: RefundTypeEnum;
    refundAmount: number;
    refundPercentage: number;
    refundDate: string;
    coinsReleased: number;
    coinsBurned: number;
    cashRefund?: number;
    refundReference?: string;
    subTransactionId?: number;
    internalRefundLogId?: string;
    refundReason?: string;
    triggeredBy?: string;
    airpayRefundRequestLogId?: number;
    airpayRefundStatus?: PaymentRefundStatusEnum;
    airpayRefundRequestedAt?: string;
    airpayRefundCompletedAt?: string;
    // Generic fields (used by PayU and new Airpay flows)
    paymentRefundRequestLogId?: number;
    refundStatus?: PaymentRefundStatusEnum;
    refundRequestedAt?: string;
    refundCompletedAt?: string;
    coinsEarnedReduction?: number; // Expected reduction based on campaign percentage
    coinsEarnedReductionApplied?: boolean; // Whether reduction has been applied
  }>;

  // Airpay auto refund tracking
  autoRefundProcessed?: boolean;
  autoRefundSkippedReason?: string;

  // Reschedule tracking
  rescheduled?: boolean;
  rescheduledAt?: string;
  rescheduledWebhookLogId?: number;
  rescheduledTripStartDate?: string;
  rescheduledTripEndDate?: string;

  // Notification tracking from OnArrival
  notifications?: Array<{
    notificationId: string;
    notificationType: string;
    receivedAt: string;
    eticketDownloadLink?: string;
    invoiceDownloadLink?: string;
  }>;
  eticketDownloadLink?: string;
  invoiceDownloadLink?: string;
  bookingStatus?: string;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [key: string]: any;
  campaignValidationRemarks?: string[];
};

export default class BookingTransaction extends BaseNumberIdModel {
  public static table = 'tbl_booking_transactions';

  @column()
  public customerId: number;

  @column()
  public transactionId: number;

  @column()
  public rewardsTransactionId: number;

  @column()
  public onArrivalOrderId: string;

  @column()
  public onArrivalTransactionId: string;

  @column()
  public utr: string;

  @column()
  public rrn: string;

  @column.date()
  public dateOfTravel: DateTime;

  // flightBookingId
  @column()
  public bookingReference: string;

  // final amount + coinsRedeemedValue
  @column()
  public baseAmount: number;

  @column()
  public convenienceFee: number;

  @column()
  public discountAmount: number;

  @column()
  public baseFare: number;

  @column()
  public taxAmount: number;

  @column()
  public coinsRedeemed: number;

  @column()
  public coinsRefunded: number;

  @column()
  public amountRefunded: number;

  @column()
  public coinsRedeemedValue: number;

  // amount in cash
  @column()
  public finalAmount: number;

  @column()
  public effectiveAmount: number;

  @column()
  public coinsEarnedStatus: CoinsEarnedStatusEnum;

  @column()
  public coinsEarned: number;

  @column.date()
  public fulfillmentDate: DateTime;

  @column.dateTime()
  public coinsCreditedAt: DateTime;

  @column()
  public transactionStatus: BookingTransactionStatusEnum;

  @column()
  public bookingStatus: BookingStatusEnum;

  @column()
  public paymentCancellationType: PaymentCancellationTypeEnum;

  @column()
  public flightDetails?: OnArrivalFlightDataType;

  @column()
  public meta: BookingTransactionMetaType;

  @column.dateTime()
  public deletedAt: DateTime;

  @column()
  public isSbmCoinUsageSynced: boolean;

  @belongsTo(() => Customer)
  public customer: BelongsTo<typeof Customer>;

  @belongsTo(() => PaymentTransaction, { foreignKey: 'transactionId' })
  public paymentTransaction: BelongsTo<typeof PaymentTransaction>;

  @hasMany(() => BookingTransactionTimeline, { foreignKey: 'bookingTransactionId' })
  public timeline: HasMany<typeof BookingTransactionTimeline>;

  public getMeta(): BookingTransactionMetaType {
    return this.meta ?? {};
  }

  public getRefundDetails(): NonNullable<BookingTransactionMetaType['refundDetails']> {
    const details = this.getMeta().refundDetails ?? [];
    // Normalize: resolve generic fields from legacy airpay* fields if not set
    return details.map((entry) => ({
      ...entry,
      paymentRefundRequestLogId: entry.paymentRefundRequestLogId ?? entry.airpayRefundRequestLogId,
      refundStatus: entry.refundStatus ?? entry.airpayRefundStatus,
      refundRequestedAt: entry.refundRequestedAt ?? entry.airpayRefundRequestedAt,
      refundCompletedAt: entry.refundCompletedAt ?? entry.airpayRefundCompletedAt,
    }));
  }

  public getResolvedOnArrivalTransactionId(): string {
    return this.onArrivalTransactionId || this.getMeta().onArrivalTransactionId || '';
  }

  public getResolvedUtr(): string {
    return this.utr || this.getMeta().utr || '';
  }

  public getResolvedDateOfTravel(): string | undefined {
    return this.dateOfTravel?.toISODate() || this.getMeta().dateOfTravel;
  }

  public getResolvedPaymentMode(): string | undefined {
    return this.paymentTransaction?.modeOfPayment || undefined;
  }

  public getRefundedCashAmount(): number {
    if (this.amountRefunded) {
      return this.amountRefunded;
    }

    return this.getRefundDetails().reduce((sum, refund) => sum + (refund.cashRefund ?? 0), 0);
  }

  public getAirpayRRN(): string {
    return this.getPaymentGatewayRRN();
  }

  public getPaymentGatewayRRN(): string {
    if (this.rrn) {
      return this.rrn;
    }

    const paymentMeta = this.paymentTransaction?.meta;
    const paymentGateway = this.paymentTransaction?.paymentGateway;

    if (paymentGateway === PaymentGatewayEnum.PAYU) {
      return (
        paymentMeta?.payuVerifyPaymentResponse?.transactionDetails?.[this.paymentTransaction.orderId]?.bankRefNum ||
        (paymentMeta?.payuCallbackResponse?.bank_ref_num as string) ||
        ''
      );
    }

    return (
      (paymentMeta?.transactionCallbackResponse?.RRN as string) ||
      (paymentMeta?.transactionStatusUpdateResponse?.RRN as string) ||
      ''
    );
  }

  public getAirpayTransactionIdFromResponse(): string {
    const paymentMeta = this.paymentTransaction?.meta;
    return (
      paymentMeta?.transactionCallbackResponse?.APTRANSACTIONID?.toString() ||
      paymentMeta?.transactionStatusUpdateResponse?.APTRANSACTIONID?.toString() ||
      ''
    );
  }

  public static async countCompletedBookings(
    customerId: number,
    excludeBookingTransactionId?: number,
  ): Promise<number> {
    const query = BookingTransaction.query()
      .pojo<{ count: string }>()
      .count('*')
      .where('customerId', customerId)
      .whereNotIn(BookingTransaction.columnName('transactionStatus'), [
        BookingTransactionStatusEnum.INITIATED,
        BookingTransactionStatusEnum.FAILED,
      ])
      .where((subQuery) => {
        subQuery
          .whereNot(
            BookingTransaction.columnName('paymentCancellationType'),
            PaymentCancellationTypeEnum.PAYMENT_TIMEOUT,
          )
          .orWhereNull(BookingTransaction.columnName('paymentCancellationType'));
      });

    if (excludeBookingTransactionId !== undefined) {
      query.whereNot('id', excludeBookingTransactionId);
    }

    const result = await query;
    return Number(result[0]?.count ?? 0);
  }
}
