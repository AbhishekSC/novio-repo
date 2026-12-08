import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    products: schema.string(),
    manualQuantity: schema.number(),
    distributionMode: schema.string(),
    orderDetails: schema.object().members({
      order_number: schema.string(),
    }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
