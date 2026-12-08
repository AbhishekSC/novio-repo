import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { ActivationFlag, ServiceTypeEnum, VerificationModeEnum, YesBankCardEventEnum } from '../contract/enums';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    partnerReferenceNumber: schema.string({ trim: true }),
    actionName: schema.enum(Object.values(YesBankCardEventEnum)),
    partnerKey: schema.string({ trim: true }),
    mobileNumber: schema.number([rules.phone()]),
    userVerificationMode: schema.enum(Object.values(VerificationModeEnum)),
    userVerificationToken: schema.string({ trim: true }, [rules.maxLength(32)]),
    consentId: schema.string({ trim: true }),
    customerKey: schema.string([rules.alphaNum()]),
    accountKey: schema.string({ trim: true }, [rules.alphaNum()]),
    serviceType: schema.enum(Object.values(ServiceTypeEnum)),
    lastFourDigits: schema.number([rules.requiredWhen('serviceType', '=', ServiceTypeEnum.S), rules.range(0, 9999)]),
    activationFlag: schema.enum(Object.values(ActivationFlag)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
