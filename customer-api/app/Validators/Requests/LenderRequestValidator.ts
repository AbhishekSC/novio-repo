import { schema } from '@ioc:Adonis/Core/Validator';

import Utils from 'App/Utils/Utils';

export default class LenderRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    term: schema.string.optional({ trim: true }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
