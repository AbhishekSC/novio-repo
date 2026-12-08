import { schema, rules } from '@ioc:Adonis/Core/Validator';

import Otp from 'App/Models/Otp';
import Utils from 'App/Utils/Utils';
import { OtpType } from 'Contracts/enums/Otp';

export default class OtpCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.number.optional([rules.unique({ table: Otp.table, column: 'id' })]),
    mobile: schema.number([rules.phone()]),
    type: schema.enum(Object.values(OtpType)),
    otp: schema.number(),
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
