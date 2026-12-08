import type { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import RequestValidator from 'App/Decorators/RequestValidator';
import Mobile from 'App/Models/Mobile';
import DcbSpenseSimBindingService from 'App/Services/DcbSpenseSimBindingService';
import Utils from 'App/Utils/Utils';
import BindSimRequestValidator from 'App/Validators/Requests/BindSimRequestValidator';
import ValidateMpinRequestValidator from 'App/Validators/Requests/ValidateMpinRequestValidator';
import { RequestHeaderEnum } from 'Contracts/enums/Core';
import { CustomerScreenEnum } from 'Contracts/enums/Customer';
import { BindResponseType, InitiateResponseType, StatusResponseType } from 'Contracts/types/SimBinding';

export default class DcbSpenseSimBindingController {
  public async initiate({ auth }: HttpContextContract): Promise<InitiateResponseType> {
    return DcbSpenseSimBindingService.initiate((auth.user as Mobile).customerId);
  }

  @RequestValidator(BindSimRequestValidator)
  public async bind({ request, auth }: HttpContextContract): Promise<BindResponseType> {
    const { deviceInfo } = request.all();
    const user = auth.user as Mobile;
    const rawIp = request.ip();
    const ip = Utils.getIpAddress(rawIp);
    return DcbSpenseSimBindingService.bind(user.customerId, { ...deviceInfo, ip });
  }

  public async status({ auth }: HttpContextContract): Promise<StatusResponseType> {
    return DcbSpenseSimBindingService.status((auth.user as Mobile).customerId);
  }

  public async setupMpin({
    request,
    auth,
  }: HttpContextContract): Promise<{ success: boolean; message?: string; action: { screen: CustomerScreenEnum } }> {
    const simBindingSignature = request.header(RequestHeaderEnum.X_BINDING_SIGNATURE) || '';

    return DcbSpenseSimBindingService.setupMpin(auth.user as Mobile, simBindingSignature);
  }

  @RequestValidator(ValidateMpinRequestValidator)
  public async validateMpin({ request, auth }: HttpContextContract): Promise<{
    success: boolean;
    action: { screen: CustomerScreenEnum };
    message?: string;
    retriesLeft?: number;
  }> {
    const { isMpinCorrect } = request.all();
    const simBindingSignature = request.header(RequestHeaderEnum.X_BINDING_SIGNATURE) || '';

    return DcbSpenseSimBindingService.validateMpin(auth.user as Mobile, { isMpinCorrect, simBindingSignature });
  }

  public async resetMpin({
    auth,
  }: HttpContextContract): Promise<{ success: boolean; action: { screen: CustomerScreenEnum } }> {
    return DcbSpenseSimBindingService.resetMpin(auth.user as Mobile);
  }

  public async registerBiometric({ auth }: HttpContextContract): Promise<{ success: boolean }> {
    return DcbSpenseSimBindingService.registerBiometric(auth.user as Mobile);
  }

  public async getAccountLockStatus({ request, auth }: HttpContextContract): Promise<{
    isUnlocked: boolean;
    unlocksIn?: string;
    action?: { screen: CustomerScreenEnum };
  }> {
    const simBindingSignature = request.header(RequestHeaderEnum.X_BINDING_SIGNATURE) || '';
    return DcbSpenseSimBindingService.getAccountLockStatus(auth.user as Mobile, simBindingSignature);
  }
}
