import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class SbmCustomerWelcomeOfferBatchUpdateRowUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    logId: schema.number.optional(),
    promoCode: schema.string.optional({ trim: true }),
    offer: schema.string.optional({ trim: true }),
    response: schema.string.optional({ trim: true }),
    success: schema.boolean.optional(),
    error: schema.boolean.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
