import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { YesBankCardTypeEnum } from 'Contracts/enums/CustomerCreditCard';

export default class YesBankStoreConsentStatusRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    consentToken: schema.string({ trim: true }),
    cardType: schema.enum.optional(Object.values(YesBankCardTypeEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'consentToken.required': 'Consent token is required',
  };
}
