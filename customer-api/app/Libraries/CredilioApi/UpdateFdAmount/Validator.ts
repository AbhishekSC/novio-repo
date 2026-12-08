import { schema } from '@ioc:Adonis/Core/Validator';

import Utils from 'App/Utils/Utils';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    applicationId: schema.number(),
    fdAmount: schema.number(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'applicationId.required': 'Application Id is required',
    'fdAmount.required': 'FD Amount is required',
  };
}
