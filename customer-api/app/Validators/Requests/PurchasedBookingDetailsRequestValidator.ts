import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class PurchasedBookingDetailsRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    bookingTransactionId: schema.number(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'bookingTransactionId.required': 'Booking transaction id is required',
    'bookingTransactionId.number': 'Booking transaction id must be a number',
  };
}
