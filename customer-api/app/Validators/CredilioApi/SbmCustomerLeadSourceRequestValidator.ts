import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class SbmCustomerLeadSourceRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerLeadId: schema.number(),
    source: schema.string(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerLeadId.required': 'Customer lead is required',
    'source.required': 'Source is required',
  };
}
