import { rules, schema } from '@ioc:Adonis/Core/Validator';

import Utils from 'App/Utils/Utils';

export default class EquenceCallbackResponseValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    mobile: schema.number([rules.phone()]),
    hash: schema.string(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'mobile.required': 'Empty or Invalid Mobile entered',
    'mobile.phone': 'Invalid Phone number',
    'hash.required': 'Empty or Invalid Hash entered',
    'hash.regex': 'Invalid Hash entered',
  };
}
