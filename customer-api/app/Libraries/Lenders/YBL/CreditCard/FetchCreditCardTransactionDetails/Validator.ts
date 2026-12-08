import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { VerificationModeEnum, YesBankCardEventEnum } from '../contract/enums';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    partnerReferenceNumber: schema.string({ trim: true }),
    actionName: schema.enum(Object.values(YesBankCardEventEnum)),
    partnerKey: schema.string([rules.minLength(5)]),
    mobileNumber: schema.number([rules.phone()]),
    userVerificationMode: schema.enum(Object.values(VerificationModeEnum)),
    userVerificationToken: schema.string({ trim: true }, [rules.maxLength(32)]),
    consentId: schema.string({ trim: true }),
    customerKey: schema.string([rules.alphaNum()]),
    accountKey: schema.string({ trim: true }, [rules.alphaNum()]),
    txnStartDate: schema.string(),
    txnEndDate: schema.string(),
    startSequenceNumber: schema.number([rules.range(0, 99999)]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
