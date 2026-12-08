import { BaseModel, column, belongsTo } from '@adonisjs/lucid/orm';
import type { BelongsTo } from '@adonisjs/lucid/types/relations';
import { DateTime } from 'luxon';
import {
  BookingTransactionStatusEnum,
  BookingStatusEnum,
  CoinsEarnedStatusEnum,
  PaymentCancellationTypeEnum,
  PaymentGatewayEnum,
} from '#contracts/enums/on_arrival';
import PaymentTransactionCache from '#models/payment_transaction_cache';

export type BookingTransactionMetaType = Record<string, any>;

// Ported from customer-api's app/Models/BookingTransaction.ts, which remains
// the source of truth during the OnArrival migration — these derived-field
// methods carry real business rules (legacy airpay*/generic field fallbacks,
// per-gateway RRN resolution) that must stay byte-identical to avoid
// silently changing booking/refund responses OnArrival or the app already depend on.
export default class BookingTransaction extends BaseModel {
  public static readonly table = 'tbl_booking_transactions';

  @column({ isPrimary: true })
  declare public id: number;

  @column()
  declare public customerId: number;

  @column()
  declare public transactionId: number | null;

  @column()
  declare public rewardsTransactionId: number | null;

  @column()
  declare public onArrivalOrderId: string | null;

  @column()
  declare public onArrivalTransactionId: string | null;

  @column()
  declare public utr: string | null;

  @column()
  declare public rrn: string | null;

  @column.date()
  declare public dateOfTravel: DateTime | null;

  @column()
  declare public bookingReference: string | null;

  @column()
  declare public baseAmount: number;

  @column()
  declare public convenienceFee: number;

  @column()
  declare public discountAmount: number;

  @column()
  declare public baseFare: number;

  @column()
  declare public taxAmount: number;

  @column()
  declare public coinsRedeemed: number;

  @column()
  declare public coinsRefunded: number;

  @column()
  declare public amountRefunded: number;

  @column()
  declare public coinsRedeemedValue: number;

  @column()
  declare public finalAmount: number;

  @column()
  declare public effectiveAmount: number;

  @column()
  declare public coinsEarnedStatus: CoinsEarnedStatusEnum;

  @column()
  declare public coinsEarned: number;

  @column.date()
  declare public fulfillmentDate: DateTime | null;

  @column.dateTime()
  declare public coinsCreditedAt: DateTime | null;

  @column()
  declare public transactionStatus: BookingTransactionStatusEnum;

  @column()
  declare public bookingStatus: BookingStatusEnum;

  @column()
  declare public paymentCancellationType: PaymentCancellationTypeEnum | null;

  @column()
  declare public flightDetails: any | null;

  @column()
  declare public meta: BookingTransactionMetaType | null;

  @column()
  declare public isSbmCoinUsageSynced: boolean;

  @column.dateTime()
  declare public deletedAt: DateTime | null;

  @column.dateTime({ autoCreate: true })
  declare public createdAt: DateTime;

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  declare public updatedAt: DateTime;

  @belongsTo(() => PaymentTransactionCache, { foreignKey: 'transactionId', localKey: 'transactionId' })
  declare public paymentTransaction: BelongsTo<typeof PaymentTransactionCache>;

  public getMeta(): BookingTransactionMetaType {
    return this.meta ?? {};
  }

  public getRefundDetails(): Array<Record<string, any>> {
    const details = this.getMeta().refundDetails ?? [];
    return details.map((entry: Record<string, any>) => ({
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
    return this.paymentTransaction?.modeOfPayment ?? undefined;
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
        paymentMeta?.payuVerifyPaymentResponse?.transactionDetails?.[this.paymentTransaction?.orderId ?? '']
          ?.bankRefNum ||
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
      .where('customerId', customerId)
      .whereNotIn('transactionStatus', [BookingTransactionStatusEnum.INITIATED, BookingTransactionStatusEnum.FAILED])
      .where((subQuery) => {
        subQuery
          .whereNot('paymentCancellationType', PaymentCancellationTypeEnum.PAYMENT_TIMEOUT)
          .orWhereNull('paymentCancellationType');
      });

    if (excludeBookingTransactionId !== undefined) {
      query.whereNot('id', excludeBookingTransactionId);
    }

    const result = await query.count('* as total');
    return Number((result[0] as unknown as { $extras: { total: string } }).$extras.total ?? 0);
  }
}
