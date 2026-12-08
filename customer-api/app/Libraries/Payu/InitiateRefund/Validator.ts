import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    key: schema.string(),
    command: schema.string(),
    var1: schema.string(),
    var2: schema.string({}, [rules.maxLength(23)]),
    var3: schema.string(),
    hash: schema.string(),
    var5: schema.string.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
