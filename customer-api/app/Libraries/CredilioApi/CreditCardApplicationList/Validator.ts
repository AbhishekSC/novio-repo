import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    mobile: schema.number.optional([rules.phone(), rules.requiredIfNotExists('pan')]),
    pan: schema.string.optional({ trim: true }, [rules.pan()]),
    currentValues: schema.array().members(schema.string({ trim: true })),
    page: schema.number.optional(),
    limit: schema.number.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
