import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { SecuredCreditCardVariantDepositAmount } from 'Contracts/constants/SecuredCards';

export default class SecuredCardScreenViewRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    fdAmount: schema.enum(Object.values(SecuredCreditCardVariantDepositAmount)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'fdAmount.required': 'FD amount is required',
    'fdAmount.enum': 'FD amount must be 2000, 10000, or 25000',
  };
}
