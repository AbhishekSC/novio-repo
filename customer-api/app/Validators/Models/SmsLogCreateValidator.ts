import { schema, rules } from '@ioc:Adonis/Core/Validator';

import SmsLog, { SmsTypeEnum } from 'App/Models/SmsLog';
import { SmsProviderEnum } from 'Contracts/enums/Sms';
import { SmsTemplateEnum } from 'Contracts/enums/SmsTemplateEnum';
import Utils from 'App/Utils/Utils';

export default class SmsLogCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.number.optional([rules.unique({ table: SmsLog.table, column: 'id' })]),
    template: schema.enum(Object.values(SmsTemplateEnum), [rules.code({ maxLength: 60 })]),
    mobile: schema.number([rules.phone()]),
    text: schema.string.optional({ trim: true }),
    params: schema.object.optional().anyMembers(),
    type: schema.enum(Object.values(SmsTypeEnum)),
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
