import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';

import AdminAuthService from 'App/Services/AdminAuthService';
import { AccessControlObjectType, StatusType } from 'Contracts/types/Core';
import RequestValidator from 'App/Decorators/RequestValidator';
import LoginRequestValidator from 'App/Validators/Requests/LoginRequestValidator';
import MobileRequestValidator from 'App/Validators/Requests/MobileRequestValidator';
import { OtpType } from 'Contracts/enums/Otp';
import Utils from 'App/Utils/Utils';

export default class AdminAuthController {
  @RequestValidator(MobileRequestValidator)
  public async requestOtp({ request }: HttpContextContract): Promise<{ otp: number | null }> {
    const { mobile } = request.all();
    const ip = Utils.getIpAddress(request.ip());
    return AdminAuthService.requestOtp({ mobile, type: OtpType.ADMIN_LOGIN, ip });
  }

  @RequestValidator(LoginRequestValidator)
  public async login({
    request,
    auth,
  }: HttpContextContract): Promise<{ type: string; token: string; accessControl: AccessControlObjectType }> {
    const { mobile, otp } = request.all();
    const ip = Utils.getIpAddress(request.ip());
    return AdminAuthService.login({ mobile, otp, ip }, auth);
  }

  public async logout({ auth }: HttpContextContract): Promise<StatusType> {
    await auth.logout();
    return { status: true };
  }
}
