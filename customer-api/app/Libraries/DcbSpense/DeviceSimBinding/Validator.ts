import { rules, schema } from '@ioc:Adonis/Core/Validator';

import Utils from 'App/Utils/Utils';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    prospectId: schema.string(),
    phone: schema.string([rules.maxLength(10)]),
    email: schema.string([rules.email()]),
    ip: schema.string(),
    deviceUuid: schema.string(),
    phoneCountryCode: schema.string(),
    manufacturer: schema.string(),
    model: schema.string(),
    appVersion: schema.string.optional(),
    osVersion: schema.string.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
