import { rules, schema } from '@ioc:Adonis/Core/Validator';

import Utils from 'App/Utils/Utils';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    pan: schema.string.optional({ trim: true }, [rules.pan({ individualOnly: true })]),
    name: schema.string({ trim: true }, [rules.name({ maxLength: 150 })]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));
}
