import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { Mode2Fa, VerificationModeEnum, YesBankCardEventEnum } from '../contract/enums';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    partnerReferenceNumber: schema.string({ trim: true }),
    actionName: schema.enum(Object.values(YesBankCardEventEnum)),
    partnerKey: schema.string({ trim: true }),
    mobileNumber: schema.number([rules.phone()]),
    userVerificationMode: schema.enum(Object.values(VerificationModeEnum)),
    userVerificationToken: schema.string({ trim: true }, [rules.maxLength(32)]),
    consentId: schema.string([rules.alphaNum()]),
    customerKey: schema.string([rules.alphaNum()]),
    accountKey: schema.string({ trim: true }, [rules.alphaNum()]),
    lastFourDigits: schema.number([rules.range(0, 9999)]),
    mode2Fa: schema.enum(Object.values(Mode2Fa)),
    value2Fa: schema.string({ trim: true }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
