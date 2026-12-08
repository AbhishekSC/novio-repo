import { type TransactionClientContract } from '@adonisjs/lucid/types/database';
import BookingTransactionTimeline from '#models/booking_transaction_timeline';
import { BookingTimelineEventTypeEnum, BookingTransactionStatusEnum, BookingStatusEnum } from '#contracts/enums/on_arrival';
import type { BookingTransactionTimelineMeta } from '#contracts/types/booking_transaction_timeline';

// Faithful port of customer-api's app/Services/OnArrival/BookingTimelineService.ts
export default class BookingTimelineService {
  public static async recordEvent(params: {
    bookingTransactionId: number;
    customerId: number;
    eventType: BookingTimelineEventTypeEnum;
    status: BookingTransactionStatusEnum;
    bookingStatus: BookingStatusEnum;
    meta: Partial<BookingTransactionTimelineMeta>;
    trx?: TransactionClientContract;
  }): Promise<BookingTransactionTimeline> {
    const timeline = new BookingTransactionTimeline();

    if (params.trx) {
      timeline.useTransaction(params.trx);
    }

    timeline.merge({
      bookingTransactionId: params.bookingTransactionId,
      customerId: params.customerId,
      eventType: params.eventType,
      status: params.status,
      bookingStatus: params.bookingStatus,
      meta: params.meta,
    });

    await timeline.save();

    return timeline;
  }

  public static async getTimeline(bookingTransactionId: number): Promise<BookingTransactionTimeline[]> {
    return BookingTransactionTimeline.query()
      .where('bookingTransactionId', bookingTransactionId)
      .orderBy('createdAt', 'asc');
  }

  public static async getEventsByType(
    bookingTransactionId: number,
    eventType: BookingTimelineEventTypeEnum,
  ): Promise<BookingTransactionTimeline[]> {
    return BookingTransactionTimeline.query()
      .where('bookingTransactionId', bookingTransactionId)
      .where('eventType', eventType)
      .orderBy('createdAt', 'asc');
  }

  public static async getLatestEvent(bookingTransactionId: number): Promise<BookingTransactionTimeline | null> {
    return BookingTransactionTimeline.query()
      .where('bookingTransactionId', bookingTransactionId)
      .orderBy('createdAt', 'desc')
      .first();
  }

  public static async getCustomerTimeline(customerId: number, limit = 50): Promise<BookingTransactionTimeline[]> {
    return BookingTransactionTimeline.query().where('customerId', customerId).orderBy('createdAt', 'desc').limit(limit);
  }
}
