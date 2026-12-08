import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import RequestValidator from 'App/Decorators/RequestValidator';
import AppsFlyerService from 'App/Services/AppsFlyerService';
import CustomerFcmTokenService from 'App/Services/CustomerFcmTokenService';
import CustomerAppsFlyerIdRequestValidator from 'App/Validators/Requests/CustomerAppsFlyerIdRequestValidator';
import CustomerFCMTokenValidator from 'App/Validators/Requests/CustomerFCMTokenRequestValidator';
import Mobile from 'App/Models/Mobile';
import { SuccessType } from 'Contracts/types/Core';

export default class CustomerTokenController {
  @RequestValidator(CustomerFCMTokenValidator)
  public async updateFCMToken({ request, auth }: HttpContextContract): Promise<SuccessType> {
    const { token } = request.all();
    return CustomerFcmTokenService.updateFCMToken(auth.user.mobile, token);
  }

  @RequestValidator(CustomerAppsFlyerIdRequestValidator)
  public async updateAppsFlyerId({ request, auth }: HttpContextContract): Promise<SuccessType> {
    const { appsFlyerId } = request.all();
    return AppsFlyerService.updateAppsFlyerId(auth.user as Mobile, appsFlyerId);
  }

  public async updateAppsFlyerDeeplinkAttributes({
    request,
    auth,
  }: HttpContextContract): Promise<SuccessType & Record<string, unknown>> {
    const data = request.body();
    return AppsFlyerService.updateAppsFlyerDeeplinkAttributes(auth.user as Mobile, data);
  }

  public async updateFirebaseAppInstanceId({ request, auth }: HttpContextContract): Promise<SuccessType> {
    const { appInstanceId } = request.all();
    return AppsFlyerService.updateFirebaseAppInstanceId(auth.user as Mobile, appInstanceId);
  }
}
