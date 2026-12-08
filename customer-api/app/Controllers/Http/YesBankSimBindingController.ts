import YesBankSimBindingService from 'App/Services/YesBankSimBindingService';
import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import Mobile from 'App/Models/Mobile';
import { StatusResponseType } from 'Contracts/types/SimBinding';
import YesbankSimBindingRequestValidator from 'App/Validators/Requests/YesbankSimBindingRequestValidator';
import RequestValidator from 'App/Decorators/RequestValidator';
import YesBankStoreConsentStatusRequestValidator from 'App/Validators/Requests/YesBankStoreConsentStatusRequestValidator';
import YesBankGetConsentStatusRequestValidator from 'App/Validators/Requests/YesBankGetConsentStatusRequestValidator';

export default class YesBankSimBindingController {
  @RequestValidator(YesbankSimBindingRequestValidator)
  public async getSimBindingStatus({ auth, request }: HttpContextContract): Promise<StatusResponseType> {
    const { deviceId } = request.all();
    return YesBankSimBindingService.getSimBindingStatus(auth.user as Mobile, deviceId);
  }

  @RequestValidator(YesbankSimBindingRequestValidator)
  public async storeSimBindingStatus({ auth, request }: HttpContextContract): Promise<StatusResponseType> {
    const { deviceId } = request.body();
    return YesBankSimBindingService.storeSimBindingStatus(auth.user as Mobile, deviceId);
  }

  @RequestValidator(YesBankGetConsentStatusRequestValidator)
  public async getConsentStatus({ auth, request }: HttpContextContract): Promise<StatusResponseType> {
    const { cardType } = request.all();
    return YesBankSimBindingService.getConsentStatus(auth.user as Mobile, cardType);
  }

  @RequestValidator(YesBankStoreConsentStatusRequestValidator)
  public async storeConsentStatus({ auth, request }: HttpContextContract): Promise<StatusResponseType> {
    const { consentToken, partnerReferenceNumber, cardType } = request.all();
    return YesBankSimBindingService.storeConsentStatus(
      auth.user as Mobile,
      consentToken,
      partnerReferenceNumber,
      cardType,
    );
  }

  public async storeYesBankCustomerLogs({ auth, request }: HttpContextContract): Promise<void> {
    const { response, step } = request.all();
    return YesBankSimBindingService.storeYesBankCustomerLogs(auth.user as Mobile, step, response);
  }
}
