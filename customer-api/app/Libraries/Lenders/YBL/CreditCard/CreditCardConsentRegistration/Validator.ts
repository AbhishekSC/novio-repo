import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { ConsentPurposeEnum, ConsentTypeEnum, VerificationModeEnum, YesBankCardEventEnum } from '../contract/enums';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    partnerReferenceNumber: schema.string({ trim: true }),
    actionName: schema.enum(Object.values(YesBankCardEventEnum)),
    partnerKey: schema.string({ trim: true }),
    mobileNumber: schema.number([rules.phone()]),
    userVerificationMode: schema.enum(Object.values(VerificationModeEnum)),
    userVerificationToken: schema.string({ trim: true }, [rules.maxLength(32)]),
    consentType: schema.enum(Object.values(ConsentTypeEnum)),
    consentPurpose: schema.enum(Object.values(ConsentPurposeEnum)),
    onboardingChannel: schema.string({ trim: true }),
    applicationReferenceNumber: schema.number([rules.range(0, 9999999999999)]),
    productCode: schema.string({ trim: true }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
