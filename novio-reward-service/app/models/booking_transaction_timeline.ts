import { BaseModel, column, belongsTo } from '@adonisjs/lucid/orm';
import type { BelongsTo } from '@adonisjs/lucid/types/relations';
import { DateTime } from 'luxon';
import { BookingTimelineEventTypeEnum, BookingTransactionStatusEnum, BookingStatusEnum } from '#contracts/enums/on_arrival';
import type { BookingTransactionTimelineMeta } from '#contracts/types/booking_transaction_timeline';
import BookingTransaction from '#models/booking_transaction';

// Faithful port of customer-api's app/Models/BookingTransactionTimeline.ts
export default class BookingTransactionTimeline extends BaseModel {
  public static readonly table = 'tbl_booking_transaction_timelines';

  @column({ isPrimary: true })
  declare public id: number;

  @column()
  declare public bookingTransactionId: number;

  @column()
  declare public customerId: number;

  @column()
  declare public eventType: BookingTimelineEventTypeEnum;

  @column()
  declare public status: BookingTransactionStatusEnum;

  @column()
  declare public bookingStatus: BookingStatusEnum;

  @column()
  declare public meta: Partial<BookingTransactionTimelineMeta> | null;

  @column.dateTime({ autoCreate: true })
  declare public createdAt: DateTime;

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  declare public updatedAt: DateTime;

  @belongsTo(() => BookingTransaction, { foreignKey: 'bookingTransactionId' })
  declare public booking: BelongsTo<typeof BookingTransaction>;
}
