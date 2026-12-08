import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { EmailSourceEnum } from 'Contracts/enums/Customer';
import { SpenseModuleEnum } from 'Contracts/enums/SbmSpense';

export default class GenerateSpenseTokenRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    termsAndCondition: schema.boolean(),
    email: schema.string.optional({ trim: true }, [rules.email()]),
    moduleType: schema.enum(Object.values(SpenseModuleEnum)),
    emailSource: schema.enum.optional(Object.values(EmailSourceEnum)),
    fdAmount: schema.number.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'termsAndCondition.required': 'Please specify if terms and conditions are accepted or not',
    'email.email': 'Enter a valid email',
    'moduleType.required': 'Module type is required',
    'moduleType.enum': 'Please Enter a valid module type',
    'emailSource.enum': 'Please enter a valid email source',
  };
}
