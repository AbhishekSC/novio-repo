import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import RequestValidator from 'App/Decorators/RequestValidator';
import Mobile from 'App/Models/Mobile';
import BookingTransactionService, { PurchasedBookingDetailsType } from 'App/Services/BookingTransactionService';
import PurchasedBookingDetailsRequestValidator from 'App/Validators/Requests/PurchasedBookingDetailsRequestValidator';

export default class BookingTransactionController {
  @RequestValidator(PurchasedBookingDetailsRequestValidator)
  public async getPurchasedBookingDetails({
    request,
    auth,
  }: HttpContextContract): Promise<PurchasedBookingDetailsType> {
    const { bookingTransactionId } = request.all();
    return BookingTransactionService.getPurchasedBookingDetails(auth.user as Mobile, bookingTransactionId);
  }
}
