import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { YesBankCardTypeEnum } from 'Contracts/enums/CustomerCreditCard';

export default class YesBankGetConsentStatusRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    cardType: schema.enum.optional(Object.values(YesBankCardTypeEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'cardType.enum': 'cardType must be one of the following values: ' + Object.values(YesBankCardTypeEnum).join(', '),
  };
}
