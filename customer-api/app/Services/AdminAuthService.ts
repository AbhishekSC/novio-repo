import { AuthContract } from '@ioc:Adonis/Addons/Auth';
import Env from '@ioc:Adonis/Core/Env';
import { DateTime } from 'luxon';

import NotFoundException from 'App/Exceptions/NotFoundException';
import ForbiddenException from 'App/Exceptions/ForbiddenException';
import Utils from 'App/Utils/Utils';
import OtpService from './OtpService';
import { OtpType } from 'Contracts/enums/Otp';
import UnProcessableException from 'App/Exceptions/UnProcessableException';
import Admin from 'App/Models/Admin';
import AdminApiToken from 'App/Models/AdminApiToken';
import { getAccessControlObject } from 'App/Policies/AdminPolicy';
import { AccessControlObjectType } from 'Contracts/types/Core';
import { AdminRolesEnum } from 'Contracts/enums/Core';
import Event from '@ioc:Adonis/Core/Event';

const MAX_CONCURRENT_SESSIONS_EXTERNAL_CALL_CENTER = Env.get('MAX_CONCURRENT_SESSIONS_EXTERNAL_CALL_CENTER');
const MAX_CONCURRENT_SESSIONS_DEFAULT = Env.get('MAX_CONCURRENT_SESSIONS_DEFAULT');
const EXTERNAL_CALL_CENTER_ALLOWED_IPS = Env.get('EXTERNAL_CALL_CENTER_ALLOWED_IPS', '')
  .split(',')
  .map((ip: string) => ip.trim())
  .filter(Boolean);

class AdminAuthService {
  public async login(
    { mobile, otp, ip }: { mobile: number; otp: number; ip: string },
    auth: AuthContract,
  ): Promise<{ type: string; token: string; role: AdminRolesEnum; accessControl: AccessControlObjectType }> {
    await this.verifyOtp(mobile, otp, OtpType.ADMIN_LOGIN);
    const adminDetail = await Admin.findBy('mobile', mobile);
    if (!adminDetail) {
      throw new NotFoundException('User with given mobile not found.');
    }

    this.assertAllowedIp(adminDetail, ip);

    const maxConcurrentSessions =
      adminDetail.roleId === AdminRolesEnum.EXTERNAL_CALL_CENTER
        ? MAX_CONCURRENT_SESSIONS_EXTERNAL_CALL_CENTER
        : MAX_CONCURRENT_SESSIONS_DEFAULT;

    const currentTimestamp = DateTime.now().toSQL();
    if (!currentTimestamp) {
      throw new Error('Unable to determine current time for session validation.');
    }

    const activeTokens = await AdminApiToken.query()
      .where('adminId', adminDetail.id)
      .where('expiresAt', '>', currentTimestamp)
      .orderBy('createdAt', 'asc');

    if (activeTokens.length >= maxConcurrentSessions) {
      await activeTokens[0].delete();
    }

    const authUser = await auth.use('admin').login(adminDetail, {
      expiresIn: `${Env.get('ADMIN_AUTH_TOKEN_EXPIRY_HOURS')} hours`,
    });

    return {
      token: authUser.token,
      type: authUser.type,
      role: adminDetail.roleId,
      accessControl: getAccessControlObject(adminDetail),
    };
  }

  public async requestOtp({
    mobile,
    type,
    ip,
  }: {
    mobile: number;
    type: OtpType;
    ip: string;
  }): Promise<{ otp: number | null }> {
    const adminDetail = await Admin.findBy('mobile', mobile);
    if (!adminDetail) {
      if (Utils.isProduction()) {
        return {
          otp: null,
        };
      }

      throw new UnProcessableException('User not found');
    }

    this.assertAllowedIp(adminDetail, ip);

    //TODO: Send SMS
    const { otp } = await this.generateOtp(mobile, type);
    const options = { mobile, otp };
    Event.emit('admin:login', options);
    return {
      otp: Utils.canSendOtpInResponse(adminDetail.mobile) ? otp : null,
    };
  }

  private async generateOtp(mobile: number, type: OtpType): Promise<{ otp: number }> {
    const otp = await OtpService.new({ mobile }, type);
    return { otp: otp.otp };
  }

  private async verifyOtp(mobile: number, otp: number, type: OtpType): Promise<boolean> {
    const isValidOtp = await OtpService.verify({ mobile }, otp, type);
    if (!isValidOtp) {
      throw new UnProcessableException('Invalid OTP. Please try again or request a new one.');
    }
    return isValidOtp;
  }

  private assertAllowedIp(adminDetail: Admin, ip: string): void {
    if (adminDetail.roleId === AdminRolesEnum.EXTERNAL_CALL_CENTER && !EXTERNAL_CALL_CENTER_ALLOWED_IPS.includes(ip)) {
      throw new ForbiddenException('Access not allowed from this IP address.');
    }
  }
}

export default new AdminAuthService();
