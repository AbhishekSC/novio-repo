import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    productId: schema.string(),
    referenceId: schema.string(),
    amount: schema.number(),
    denominationDetails: schema.array().members(
      schema.object().members({
        denomination: schema.number(),
        quantity: schema.number(),
      }),
    ),
    customerDetails: schema.object.optional().members({
      name: schema.string(),
      phoneNumber: schema.string(),
      email: schema.string.optional(),
    }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
