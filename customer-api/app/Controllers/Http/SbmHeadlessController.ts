import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import RequestValidator from 'App/Decorators/RequestValidator';
import SbmHeadlessService, { SbmHeadlessPincodeServiceabilityResponse } from 'App/Services/SbmHeadlessService';
import SbmHeadlessPincodeRequestValidator from 'App/Validators/Requests/SbmHeadlessPincodeRequestValidator';
import SbmHeadlessContentKeyRequestValidator from 'App/Validators/Requests/SbmHeadlessContentKeyRequestValidator';
import SbmHeadlessUpdateDataRequestValidator from 'App/Validators/Requests/SbmHeadlessUpdateDataRequestValidator';
import { SbmHeadlessContentByKeyType } from 'Contracts/constants/SbmHeadless';
import { SbmHeadlessContentKeyEnum, SbmHeadlessScreenEnum } from 'Contracts/enums/SbmHeadless';
import SbmHeadlessEventRequestValidator from 'App/Validators/Requests/SbmHeadlessEventRequestValidator';
import { SuccessType } from '../../../contracts/types/Core';
import Mobile from 'App/Models/Mobile';
import {
  SbmHeadlessGetDataResponseType,
  SbmHeadlessUpdateDataByScreenType,
  SbmHeadlessUpdateDataResponseType,
} from 'Contracts/types/SbmHeadless';
import SbmHeadlessGetDataRequestValidator from 'App/Validators/Requests/SbmHeadlessGetDataRequestValidator';
import GenerateSpenseTokenRequestValidator from 'App/Validators/Requests/GenerateSpenseTokenRequestValidator';
import Utils from 'App/Utils/Utils';
import { CustomerGenerateTokenResponseType } from 'App/Services/CustomerSpenseService';

export default class SbmHeadlessController {
  @RequestValidator(SbmHeadlessGetDataRequestValidator)
  public async getDataByScreen({ auth, request }: HttpContextContract): Promise<SbmHeadlessGetDataResponseType> {
    const { screenName } = request.all() as { screenName: SbmHeadlessScreenEnum };
    return SbmHeadlessService.getDataByScreen(auth.user as Mobile, screenName);
  }

  @RequestValidator(SbmHeadlessUpdateDataRequestValidator)
  public async updateDataByScreen({
    auth,
    request,
  }: HttpContextContract): Promise<SbmHeadlessUpdateDataResponseType<keyof SbmHeadlessUpdateDataByScreenType>> {
    const { screenName, email } = request.all() as {
      screenName: keyof SbmHeadlessUpdateDataByScreenType;
      email?: string;
    };
    return SbmHeadlessService.updateDataByScreen(auth.user as Mobile, screenName, { email });
  }

  @RequestValidator(SbmHeadlessPincodeRequestValidator)
  public async validatePincode({
    auth,
    request,
  }: HttpContextContract): Promise<SbmHeadlessPincodeServiceabilityResponse> {
    const { pincode } = request.all() as { pincode: number };
    return SbmHeadlessService.validatePincode(auth.user as Mobile, pincode);
  }

  @RequestValidator(SbmHeadlessContentKeyRequestValidator)
  public getConsentsAndOffers({
    request,
  }: HttpContextContract): SbmHeadlessContentByKeyType | SbmHeadlessContentByKeyType[SbmHeadlessContentKeyEnum] {
    const { key } = request.all() as { key?: SbmHeadlessContentKeyEnum };
    return SbmHeadlessService.getConsentsAndOffers(key);
  }

  @RequestValidator(SbmHeadlessEventRequestValidator)
  public async trackEvent({ request, auth }: HttpContextContract): Promise<SuccessType> {
    const { eventData } = request.all();
    return SbmHeadlessService.trackEvent(auth.user as Mobile, eventData);
  }

  @RequestValidator(GenerateSpenseTokenRequestValidator)
  public async generateToken({ request, auth }: HttpContextContract): Promise<CustomerGenerateTokenResponseType> {
    const { termsAndCondition, email, moduleType, emailSource, fdAmount } = request.all();
    const rawIp = request.ip();
    const ip = Utils.getIpAddress(rawIp);

    return SbmHeadlessService.generateToken(
      auth.user as Mobile,
      {
        termsAndCondition,
        email,
        moduleType,
        emailSource,
        fdAmount,
      },
      ip,
    );
  }

  public async getDefaultFdAmount({}: HttpContextContract): Promise<{
    default: number;
    current: number;
    tenure: Record<string, unknown>;
    interestPayout: string;
    onMaturity: string;
  }> {
    return {
      default: 5000,
      current: 5000,
      tenure: {
        day: 390,
        month: 0,
        year: 0,
      },
      interestPayout: 'ON_MATURITY',
      onMaturity: 'RENEW',
    };
  }
}
