import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class DcbSpenseWebGenerateTokenRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    mobile: schema.number([rules.phone()]),
    webSource: schema.string.optional(),
    ipAddress: schema.string(),
    fdAmount: schema.number.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'mobile.required': 'Mobile number is required',
    'mobile.phone': 'Enter a valid mobile number',
    'ipAddress.required': 'IP Address is required',
  };
}
