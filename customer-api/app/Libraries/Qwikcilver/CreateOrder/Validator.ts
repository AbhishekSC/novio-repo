import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    address: schema.object().members({
      firstname: schema.string(),
      telephone: schema.string(),
      country: schema.string(),
      postcode: schema.string(),
      email: schema.string(),
    }),
    billing: schema.object().members({
      firstname: schema.string(),
      telephone: schema.string(),
      country: schema.string(),
      postcode: schema.string(),
      line1: schema.string(),
      city: schema.string(),
      email: schema.string(),
      region: schema.string(),
    }),
    payments: schema.array().members(
      schema.object().members({
        amount: schema.number(),
        code: schema.string(),
      }),
    ),
    referenceNo: schema.string(),
    syncOnly: schema.boolean(),
    deliveryMode: schema.enum(['API']),
    products: schema.array().members(
      schema.object().members({
        price: schema.number(),
        qty: schema.number(),
        sku: schema.string(),
        currency: schema.string(),
      }),
    ),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
