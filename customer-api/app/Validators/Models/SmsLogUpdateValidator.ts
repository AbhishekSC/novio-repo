import { schema, rules } from '@ioc:Adonis/Core/Validator';
import { SmsTypeEnum } from 'App/Models/SmsLog';
import { SmsTemplateEnum } from 'Contracts/enums/SmsTemplateEnum';
import { SmsProviderEnum } from 'Contracts/enums/Sms';
import Utils from 'App/Utils/Utils';

export default class SmsLogUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    template: schema.enum.optional(Object.values(SmsTemplateEnum), [rules.code({ maxLength: 60 })]),
    mobile: schema.number.optional([rules.phone()]),
    text: schema.string.optional({ trim: true }),
    params: schema.object.optional().anyMembers(),
    type: schema.enum.optional(Object.values(SmsTypeEnum)),
    provider: schema.enum.optional(Object.values(SmsProviderEnum)),
    sent: schema.boolean.optional(),
    sentAt: schema.date.optional(),
    responseRaw: schema.string.optional(),
    response: schema.object.optional().anyMembers(),
    error: schema.boolean.optional(),
    errorAt: schema.date.optional(),
    errorDetails: schema.string.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    template: 'Please provide valid Template name',
    mobile: 'Please provide valid mobile number',
  };
}
