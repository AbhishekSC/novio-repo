import { BelongsTo, belongsTo, column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { BookingTimelineEventTypeEnum } from 'Contracts/enums/OnArrival';
import { BookingTransactionStatusEnum, BookingStatusEnum } from './BookingTransaction';
import { BookingTransactionTimelineMeta } from 'Contracts/types/BookingTransactionTimeline';
import BookingTransaction from './BookingTransaction';

export default class BookingTransactionTimeline extends BaseNumberIdModel {
  public static table = 'tbl_booking_transaction_timelines';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public bookingTransactionId: number;

  @column()
  public customerId: number;

  @column()
  public eventType: BookingTimelineEventTypeEnum;

  @column()
  public status: BookingTransactionStatusEnum;

  @column()
  public bookingStatus: BookingStatusEnum;

  @column()
  public meta: Partial<BookingTransactionTimelineMeta>;

  @belongsTo(() => BookingTransaction, { foreignKey: 'bookingTransactionId' })
  public booking: BelongsTo<typeof BookingTransaction>;
}
