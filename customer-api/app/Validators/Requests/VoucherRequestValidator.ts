import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class VoucherRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    voucherId: schema.string(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'voucherId.required': 'VoucherId is required',
  };
}
