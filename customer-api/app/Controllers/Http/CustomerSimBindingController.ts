import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import RequestValidator from 'App/Decorators/RequestValidator';
import Mobile from 'App/Models/Mobile';
import CustomerSimBindingService from 'App/Services/CustomerSimBindingService';
import {
  BindResponseType,
  InitiateResponseType,
  StatusResponseType,
  ValidateSimBindingResponseType,
} from 'Contracts/types/SimBinding';
import BindSimRequestValidator from 'App/Validators/Requests/BindSimRequestValidator';
import ValidateMpinRequestValidator from 'App/Validators/Requests/ValidateMpinRequestValidator';
import { CustomerScreenEnum, SpenseLender } from 'Contracts/enums/Customer';
import { RequestHeaderEnum } from 'Contracts/enums/Core';
import Utils from 'App/Utils/Utils';

export default class CustomerSimBindingController {
  public async initiate({ auth }: HttpContextContract): Promise<InitiateResponseType> {
    return CustomerSimBindingService.initiate((auth.user as Mobile).customerId);
  }

  @RequestValidator(BindSimRequestValidator)
  public async bind({ request, auth }: HttpContextContract): Promise<BindResponseType> {
    const { deviceInfo } = request.all();
    const user = auth.user as Mobile;
    const rawIp = request.ip();
    const ip = Utils.getIpAddress(rawIp);
    return CustomerSimBindingService.bind(user.customerId, { ...deviceInfo, ip });
  }

  public async status({ auth }: HttpContextContract): Promise<StatusResponseType> {
    return CustomerSimBindingService.status((auth.user as Mobile).customerId);
  }

  public async validate({ request, auth }: HttpContextContract): Promise<ValidateSimBindingResponseType> {
    const simBindingSignature = request.header(RequestHeaderEnum.X_BINDING_SIGNATURE);

    return CustomerSimBindingService.validate((auth.user as Mobile).customerId, simBindingSignature);
  }

  public async setupMpin({ request, auth }: HttpContextContract): Promise<{
    success: boolean;
    message?: string;
    action: { screen: CustomerScreenEnum; lenderId?: SpenseLender };
  }> {
    const simBindingSignature = request.header(RequestHeaderEnum.X_BINDING_SIGNATURE) || '';

    return CustomerSimBindingService.setupMpin(auth.user as Mobile, simBindingSignature);
  }

  @RequestValidator(ValidateMpinRequestValidator)
  public async validateMpin({ request, auth }: HttpContextContract): Promise<{
    success: boolean;
    action: { screen: CustomerScreenEnum; lenderId?: SpenseLender };
    message?: string;
    retriesLeft?: number;
  }> {
    const { isMpinCorrect } = request.all();
    const simBindingSignature = request.header(RequestHeaderEnum.X_BINDING_SIGNATURE) || '';

    return CustomerSimBindingService.validateMpin(auth.user as Mobile, { isMpinCorrect, simBindingSignature });
  }

  public async getCustomerMaskedPan({ auth }: HttpContextContract): Promise<{ start: string; end: string }> {
    return CustomerSimBindingService.getCustomerMaskedPan(auth.user as Mobile);
  }

  public async resetMpin({
    auth,
  }: HttpContextContract): Promise<{ success: boolean; action: { screen: CustomerScreenEnum } }> {
    return CustomerSimBindingService.resetMpinInitiateSimBinding(auth.user as Mobile);
  }

  public async registerBiometric({ auth }: HttpContextContract): Promise<{ success: boolean }> {
    return CustomerSimBindingService.registerBiometric(auth.user as Mobile);
  }

  public async getCustomerName({ auth }: HttpContextContract): Promise<{ name: string }> {
    return CustomerSimBindingService.getCustomerName(auth.user as Mobile);
  }

  public async getAccountLockStatus({ request, auth }: HttpContextContract): Promise<{
    isUnlocked: boolean;
    unlocksIn?: string;
    action?: { screen: CustomerScreenEnum };
  }> {
    const simBindingSignature = request.header(RequestHeaderEnum.X_BINDING_SIGNATURE) || '';

    return CustomerSimBindingService.getAccountLockStatus(auth.user as Mobile, simBindingSignature);
  }
}
