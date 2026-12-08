import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class IobApplicationLogUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number.optional(),
    iobCustomerDetailId: schema.number.optional(),
    success: schema.boolean.optional(),
    error: schema.boolean.optional(),
    errorAt: schema.date.nullableAndOptional(),
    errorDetails: schema.string.nullableAndOptional({ trim: true }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
