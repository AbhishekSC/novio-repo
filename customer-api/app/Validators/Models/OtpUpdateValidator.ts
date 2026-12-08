import { schema, rules } from '@ioc:Adonis/Core/Validator';

import Utils from 'App/Utils/Utils';
import { OtpType } from 'Contracts/enums/Otp';

export default class OtpUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    mobile: schema.number.optional([rules.phone()]),
    otp: schema.number.optional(),
    type: schema.enum.optional(Object.values(OtpType)),
    count: schema.number.optional(),
    expiry: schema.number.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'mobile.required': 'Mobile is required',
    'mobile.phone': 'Mobile must be a valid 10 digit mobile number',
    'otp.required': 'OTP is required',
    'count.required': 'Count is Required',
  };
}
