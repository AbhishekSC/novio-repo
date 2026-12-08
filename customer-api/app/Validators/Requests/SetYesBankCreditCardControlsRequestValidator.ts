import { rules, schema } from '@ioc:Adonis/Core/Validator';
import {
  AtmRestrictFlagEnum,
  ContactlessRestrictFlag,
  EcomRestrictFlagEnum,
  Mode2Fa,
  PosRestrictFlagEnum,
} from 'App/Libraries/Lenders/YBL/CreditCard/contract/enums';
import Utils from 'App/Utils/Utils';
import { YesBankCardTypeEnum } from 'Contracts/enums/CustomerCreditCard';

export default class SetYesBankCreditCardControlsRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    lastFourDigits: schema.number([rules.range(0, 9999)]),
    mode2Fa: schema.enum(Object.values(Mode2Fa)),
    value2Fa: schema.string({ trim: true }),
    posRestrictFlg: schema.enum.optional(Object.values(PosRestrictFlagEnum)),
    posDomSingleTxnLimit: schema.number.optional(),
    posIntlSingleTxn: schema.number.optional(),
    atmRestrictFlg: schema.enum.optional(Object.values(AtmRestrictFlagEnum)),
    atmDomSingleTxnLimit: schema.number.optional(),
    atmIntlSingleTxnLimit: schema.number.optional(),
    ecomRestrictFlg: schema.enum.optional(Object.values(EcomRestrictFlagEnum)),
    ecomDomSingleTxnLimit: schema.number.optional(),
    ecomIntlSingleTxnLimit: schema.number.optional(),
    contactlessRestrictFlg: schema.enum.optional(Object.values(ContactlessRestrictFlag)),
    contactlessDomSingleTxnLimit: schema.number.optional(),
    contactlessIntlSingleTxnLimit: schema.number.optional(),
    partnerReferenceNumber: schema.string({ trim: true }),
    cardType: schema.enum.optional(Object.values(YesBankCardTypeEnum)),
    dpRestrictInd: schema.number.optional(),
    dpSinglSpendLmt: schema.number.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'lastFourDigits.required': 'lastFourDigits is required',
    'mode2Fa.required': 'mode2Fa is required',
    'value2Fa.required': 'value2Fa is required',
    'partnerReferenceNumber.required': 'partnerReferenceNumber is required',
  };
}
