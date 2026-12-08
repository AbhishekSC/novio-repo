import { schema, rules } from '@ioc:Adonis/Core/Validator';

import SmsTemplate from 'App/Models/SmsTemplate';
import Utils from 'App/Utils/Utils';
import { SmsTemplateEnum } from 'Contracts/enums/SmsTemplateEnum';

export default class SmsTemplateCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.number.optional([rules.unique({ table: SmsTemplate.table, column: 'id' })]),
    name: schema.enum(Object.values(SmsTemplateEnum), [
      rules.code({ maxLength: 60 }),
      rules.unique({ table: SmsTemplate.table, column: 'name' }),
    ]),
    text: schema.string({ trim: true }),
    dltTemplateId: schema.string({ trim: true }, [rules.maxLength(40), rules.regex(Utils.NUMERIC)]),
    isActive: schema.boolean.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'name.required': 'Please provide valid Template name',
    'name.unique': 'Template with given name already exists.',
    'name.maxLength': 'Name should be max {{ options.maxLength }} characters',
    'dltTemplateId.maxLength': 'DLT Template should be max {{ options.maxLength }} characters',
    'dltTemplateId.regex': 'DLT Template id should contain numbers only.',
  };
}
