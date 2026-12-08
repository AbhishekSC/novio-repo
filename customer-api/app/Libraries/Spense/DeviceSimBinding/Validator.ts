import { rules, schema } from '@ioc:Adonis/Core/Validator';

import Utils from 'App/Utils/Utils';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    phoneCountryCode: schema.string({ trim: true }),
    phone: schema.string({ trim: true }, [rules.maxLength(10)]),
    email: schema.string({ trim: true }, [rules.email()]),
    ip: schema.string({ trim: true }),
    deviceUuid: schema.string({ trim: true }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
