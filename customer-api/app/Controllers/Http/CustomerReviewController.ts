import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import RequestValidator from 'App/Decorators/RequestValidator';
import CustomerReview from 'App/Models/CustomerReview';
import Mobile from 'App/Models/Mobile';
import CustomerReviewService, { CustomerReviewRequestType } from 'App/Services/CustomerReviewService';
import CustomerReviewRequestValidator from 'App/Validators/Requests/CustomerReviewRequestValidator';

export default class CustomerReviewController {
  @RequestValidator(CustomerReviewRequestValidator)
  public async addCustomerReview({ auth, request }: HttpContextContract): Promise<CustomerReview | null> {
    const payload = request.all();
    return CustomerReviewService.addCustomerReview(auth.user as Mobile, payload as CustomerReviewRequestType);
  }
}
