import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    prospectId: schema.string(),
    redirectUrl: schema.string.optional({ trim: true }, [rules.url()]),
    attributes: schema.object().members({
      customerId: schema.string(),
      amount: schema.string.optional(),
      journeyType: schema.string.optional(),
    }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
