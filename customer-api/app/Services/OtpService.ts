import Utils from 'App/Utils/Utils';
import { DateTime } from 'luxon';
import UnProcessableException from 'App/Exceptions/UnProcessableException';
import Otp from 'App/Models/Otp';
import { OtpType } from 'Contracts/enums/Otp';

class OtpService {
  public async new({ mobile }: { mobile: number }, type: OtpType, expiry = 5): Promise<Otp> {
    const otpInstance = await Otp.findOneBy({ mobile, type });
    if (!otpInstance || !otpInstance.isCreatedToday()) {
      await otpInstance?.delete();
      return Otp.create({
        mobile,
        type: type,
        otp: Utils.otp(),
        expiry: DateTime.local().plus({ minutes: expiry }).toMillis(),
      });
    }

    if (otpInstance.hasLimitExceeded()) {
      throw new UnProcessableException('Your request for OTP has exceeded daily limit.');
    }

    if (!otpInstance.isExpired()) {
      otpInstance.count += 1;
      await otpInstance.save();
      return otpInstance;
    }

    return otpInstance
      .merge({
        count: otpInstance.count + 1,
        otp: Utils.otp(),
        expiry: DateTime.local().plus({ minutes: expiry }).toMillis(),
      })
      .save();
  }

  public async verify({ mobile }: { mobile: number }, otp: number, type: OtpType): Promise<boolean> {
    const otpInstance = await Otp.findOneBy({ mobile, type, otp });

    const result = otpInstance !== null && !otpInstance.isExpired();

    if (result) {
      await otpInstance?.delete();
    }

    return result;
  }
}

export default new OtpService();
