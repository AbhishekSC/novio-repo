import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class OnArrivalReportRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    from: schema.string(),
    to: schema.string(),
    customerCode: schema.string.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'from.required': 'The from date is required',
    'to.required': 'The to date is required',
    'customerCode.string': 'The customer code must be a string',
  };
}
