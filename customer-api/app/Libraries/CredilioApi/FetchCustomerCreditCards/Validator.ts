import { rules, schema } from '@ioc:Adonis/Core/Validator';

import Utils from 'App/Utils/Utils';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    pan: schema.string.optional({ trim: true }, [rules.pan()]),
    mobile: schema.number.optional([rules.phone(), rules.requiredIfNotExists('pan')]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
