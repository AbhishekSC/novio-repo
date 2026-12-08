import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import {
  AtmRestrictFlagEnum,
  ContactlessRestrictFlag,
  EcomRestrictFlagEnum,
  Mode2Fa,
  PosRestrictFlagEnum,
  VerificationModeEnum,
  YesBankCardEventEnum,
} from '../contract/enums';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    partnerReferenceNumber: schema.string({ trim: true }, [rules.alphaNum()]),
    actionName: schema.enum(Object.values(YesBankCardEventEnum)),
    partnerKey: schema.string({ trim: true }, [rules.alphaNum()]),
    mobileNumber: schema.number([rules.phone()]),
    userVerificationMode: schema.enum(Object.values(VerificationModeEnum)),
    userVerificationToken: schema.string({ trim: true }, [rules.maxLength(32)]),
    consentId: schema.string({ trim: true }, [rules.alphaNum()]),
    customerKey: schema.string({ trim: true }, [rules.alphaNum()]),
    accountKey: schema.string({ trim: true }, [rules.alphaNum()]),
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
    dpRestrictInd: schema.number.optional(),
    dpSinglSpendLmt: schema.number.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
