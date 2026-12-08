import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import RequestValidator from 'App/Decorators/RequestValidator';
import OnArrivalService from 'App/Services/OnArrival/OnArrivalService';
// InitiatePaymentRequestValidator no longer used — only initiatePayment()
// below needed it, and that's retired now too.
// import InitiatePaymentRequestValidator from 'App/Validators/Requests/OnArrival/InitiatePaymentRequestValidator';
import GetAirpayTransactionDetailsRequestValidator from 'App/Validators/Requests/OnArrival/GetAirpayTransactionDetailsRequestValidator';
import Mobile from 'App/Models/Mobile';
import Customer from 'App/Models/Customer';
import {
  OnArrivalTokenResponseType,
  OnArrivalProfileResponseType,
  // OnArrivalInitiatePaymentResponseType no longer used — see retired initiatePayment() below.
  OnArrivalGetAirpayDetailsResponseType,
} from 'Contracts/types/OnArrival';
import PaymentGateway from 'App/Services/PaymentGateway';
import { RequestHeaderEnum } from '../../../contracts/enums/Core';
import { ScreenViewResponseType } from 'App/Services/CustomerScreenViewService';

// getPaymentStatus/initiateRefund/getRefundDetails/getTransactionStatus/
// handleWebhook/handleNotification/initiatePayment retired — OnArrival now
// calls novio-reward-service directly for all of these
// (app/controllers/onarrival_controller.ts there). initiatePayment was found
// still live here long after reward-service's version had already been
// built and tested — both were simultaneously reachable; see the route
// file's comment for the full story. fetchProfile stays here (needs full
// Customer entity data reward-service doesn't own).
export default class OnArrivalController {
  public async getToken({ auth }: HttpContextContract): Promise<OnArrivalTokenResponseType> {
    return OnArrivalService.generateToken(auth.user as Mobile);
  }

  public async fetchProfile({ request }: HttpContextContract): Promise<OnArrivalProfileResponseType> {
    const customer = request.customer as Customer;
    return OnArrivalService.getProfile(request, customer);
  }

  // Retired — see class-level comment above.
  // @RequestValidator(InitiatePaymentRequestValidator)
  // public async initiatePayment({ request }: HttpContextContract): Promise<OnArrivalInitiatePaymentResponseType> {
  //   const customer = request.customer as Customer;
  //   return OnArrivalService.initiatePayment(request, customer.id);
  // }

  @RequestValidator(GetAirpayTransactionDetailsRequestValidator)
  public async getAirpayTransactionDetails({
    request,
  }: HttpContextContract): Promise<OnArrivalGetAirpayDetailsResponseType> {
    const transactionId = PaymentGateway.getTransactionId(request.body());
    const appVersion = request.header(RequestHeaderEnum.X_APP_VERSION) as string;
    return OnArrivalService.getAirpayTransactionDetails(String(transactionId), appVersion);
  }

  public async getTravelCoinDetails({ auth }: HttpContextContract): Promise<ScreenViewResponseType[] | null> {
    return OnArrivalService.getTravelCoinDetails(auth.user as Mobile);
  }
}
