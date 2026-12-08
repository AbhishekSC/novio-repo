import type { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import RequestValidator from 'App/Decorators/RequestValidator';
import Mobile from 'App/Models/Mobile';
import IobSimBindingService from 'App/Services/IobSimBindingService';
import Utils from 'App/Utils/Utils';
import BindSimRequestValidator from 'App/Validators/Requests/BindSimRequestValidator';
import ValidateMpinRequestValidator from 'App/Validators/Requests/ValidateMpinRequestValidator';
import { RequestHeaderEnum } from 'Contracts/enums/Core';
import { CustomerScreenEnum } from 'Contracts/enums/Customer';
import { BindResponseType, InitiateResponseType, StatusResponseType } from 'Contracts/types/SimBinding';

export default class IobSimBindingController {
  public async initiate({ auth }: HttpContextContract): Promise<InitiateResponseType> {
    return IobSimBindingService.initiate((auth.user as Mobile).customerId);
  }

  @RequestValidator(BindSimRequestValidator)
  public async bind({ request, auth }: HttpContextContract): Promise<BindResponseType> {
    const { deviceInfo } = request.all();
    const user = auth.user as Mobile;
    const rawIp = request.ip();
    const ip = Utils.getIpAddress(rawIp);
    return IobSimBindingService.bind(user.customerId, { ...deviceInfo, ip });
  }

  public async status({ auth }: HttpContextContract): Promise<StatusResponseType> {
    return IobSimBindingService.status((auth.user as Mobile).customerId);
  }

  public async setupMpin({
    request,
    auth,
  }: HttpContextContract): Promise<{ success: boolean; message?: string; action: { screen: CustomerScreenEnum } }> {
    const simBindingSignature = request.header(RequestHeaderEnum.X_BINDING_SIGNATURE) || '';

    return IobSimBindingService.setupMpin(auth.user as Mobile, simBindingSignature);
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

    return IobSimBindingService.validateMpin(auth.user as Mobile, { isMpinCorrect, simBindingSignature });
  }

  public async resetMpin({
    auth,
  }: HttpContextContract): Promise<{ success: boolean; action: { screen: CustomerScreenEnum } }> {
    return IobSimBindingService.resetMpin(auth.user as Mobile);
  }

  public async registerBiometric({ auth }: HttpContextContract): Promise<{ success: boolean }> {
    return IobSimBindingService.registerBiometric(auth.user as Mobile);
  }

  public async getAccountLockStatus({ request, auth }: HttpContextContract): Promise<{
    isUnlocked: boolean;
    unlocksIn?: string;
    action?: { screen: CustomerScreenEnum };
  }> {
    const simBindingSignature = request.header(RequestHeaderEnum.X_BINDING_SIGNATURE) || '';
    return IobSimBindingService.getAccountLockStatus(auth.user as Mobile, simBindingSignature);
  }
}
