import { schema } from '@ioc:Adonis/Core/Validator';

import Utils from 'App/Utils/Utils';

export default class UpdateDcbCustomerLeadIdRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerLeadId: schema.number(),
    mobile: schema.number(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'mobile.required': 'Mobile number is required',
    'mobile.number': 'Mobile must be a valid number',
    'customerLeadId.required': 'Customer Lead Id is required',
  };
}
