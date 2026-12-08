import { TransactionClientContract } from '@ioc:Adonis/Lucid/Database';
import BookingTransactionTimeline from 'App/Models/BookingTransactionTimeline';
import { BookingTimelineEventTypeEnum } from 'Contracts/enums/OnArrival';
import { BookingTransactionStatusEnum, BookingStatusEnum } from 'App/Models/BookingTransaction';
import { BookingTransactionTimelineMeta } from 'Contracts/types/BookingTransactionTimeline';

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
    const timeline = await BookingTransactionTimeline.query()
      .where('bookingTransactionId', bookingTransactionId)
      .orderBy('createdAt', 'asc');

    return timeline;
  }

  public static async getEventsByType(
    bookingTransactionId: number,
    eventType: BookingTimelineEventTypeEnum,
  ): Promise<BookingTransactionTimeline[]> {
    const events = await BookingTransactionTimeline.query()
      .where('bookingTransactionId', bookingTransactionId)
      .where('eventType', eventType)
      .orderBy('createdAt', 'asc');

    return events;
  }

  public static async getLatestEvent(bookingTransactionId: number): Promise<BookingTransactionTimeline | null> {
    const latestEvent = await BookingTransactionTimeline.query()
      .where('bookingTransactionId', bookingTransactionId)
      .orderBy('createdAt', 'desc')
      .first();

    return latestEvent;
  }

  public static async getCustomerTimeline(customerId: number, limit = 50): Promise<BookingTransactionTimeline[]> {
    const timeline = await BookingTransactionTimeline.query()
      .where('customerId', customerId)
      .orderBy('createdAt', 'desc')
      .limit(limit);

    return timeline;
  }
}
