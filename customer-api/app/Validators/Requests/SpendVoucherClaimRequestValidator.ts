import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class SpendVoucherClaimRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerSpendVoucherId: schema.number([rules.unsigned()]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerSpendVoucherId.required': 'Customer spend voucher id is required',
  };
}
