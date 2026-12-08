import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { YesBankCardTypeEnum } from 'Contracts/enums/CustomerCreditCard';

export default class FetchYesBankCreditCardShortInformationRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    lastFourDigits: schema.number([rules.range(0, 9999)]),
    partnerReferenceNumber: schema.string({ trim: true }),
    cardType: schema.enum.optional(Object.values(YesBankCardTypeEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'lastFourDigits.required': 'lastFourDigits is required',
    'partnerReferenceNumber.required': 'partnerReferenceNumber is required',
    'cardType.enum': 'cardType must be one of the following values: ' + Object.values(YesBankCardTypeEnum).join(', '),
  };
}
