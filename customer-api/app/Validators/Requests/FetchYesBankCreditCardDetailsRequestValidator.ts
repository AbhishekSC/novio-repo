import { rules, schema } from '@ioc:Adonis/Core/Validator';
import { Mode2Fa } from 'App/Libraries/Lenders/YBL/CreditCard/contract/enums';
import Utils from 'App/Utils/Utils';
import { YesBankCardTypeEnum } from 'Contracts/enums/CustomerCreditCard';

export default class FetchYesBankCreditCardDetailsRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    lastFourDigits: schema.number([rules.range(0, 9999)]),
    mode2Fa: schema.enum(Object.values(Mode2Fa)),
    value2Fa: schema.string({ trim: true }),
    partnerReferenceNumber: schema.string({ trim: true }),
    cardType: schema.enum.optional(Object.values(YesBankCardTypeEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'lastFourDigits.required': 'lastFourDigits is required',
    'mode2Fa.required': 'mode2Fa is required',
    'value2Fa.required': 'value2Fa is required',
    'partnerReferenceNumber.required': 'partnerReferenceNumber is required',
    'cardType.enum': 'cardType must be one of the following values: ' + Object.values(YesBankCardTypeEnum).join(', '),
  };
}
