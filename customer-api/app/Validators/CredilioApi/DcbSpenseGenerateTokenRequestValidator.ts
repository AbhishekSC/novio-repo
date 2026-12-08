import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { EmailSourceEnum } from 'Contracts/enums/Customer';
import { DcbSpenseModuleEnum } from 'Contracts/enums/DcbSpense';

export default class DcbSpenseGenerateTokenRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    termsAndCondition: schema.boolean.optional(),
    email: schema.string.optional({ trim: true }, [rules.email()]),
    pan: schema.string.optional({ trim: true }, [rules.pan({ individualOnly: true })]),
    birthDate: schema.string.optional(),
    fullName: schema.string.optional({ trim: true }, [rules.name({ maxLength: 150 })]),
    moduleType: schema.enum(Object.values(DcbSpenseModuleEnum)),
    emailSource: schema.enum.optional(Object.values(EmailSourceEnum)),
    fdAmount: schema.number.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'termsAndCondition.required': 'Please specify if terms and conditions are accepted or not',
    'email.required': 'Email is required',
    'email.email': 'Enter a valid email',
    'moduleType.required': 'Module type is required',
    'moduleType.enum': 'Please Enter a valid module type',
    'emailSource.enum': 'Please enter a valid email source',
  };
}
