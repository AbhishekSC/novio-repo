import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class OnArrivalLogCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number.optional(),
    bookingTransactionId: schema.number.optional(),
    endpoint: schema.string({ trim: true }, [rules.maxLength(255)]),
    method: schema.string({ trim: true }, [rules.maxLength(10)]),
    requestHeaders: schema.object.nullableAndOptional().anyMembers(),
    requestPayload: schema.object.nullableAndOptional().anyMembers(),
    responsePayload: schema.object.nullableAndOptional().anyMembers(),
    responseStatusCode: schema.number.optional(),
    responseTimeMs: schema.number.optional(),
    error: schema.boolean.optional(),
    errorMessage: schema.string.nullableAndOptional({ trim: true }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'endpoint.required': 'Endpoint is required',
    'endpoint.maxLength': 'Endpoint cannot exceed {{ options.maxLength }} characters',
    'method.required': 'Method is required',
    'method.maxLength': 'Method cannot exceed {{ options.maxLength }} characters',
  };
}
