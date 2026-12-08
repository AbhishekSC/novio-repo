import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class AdminCustomerApplicationListRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    page: schema.number(),
    limit: schema.number.optional(),
    customerId: schema.number.optional(),
    customerMobileNumber: schema.number.optional([rules.phone()]),
    airpayId: schema.number.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'page.required': 'Page number is required',
  };
}
