import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class AdminCustomerUnmaskFieldRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number(),
    screen: schema.string(),
    fieldName: schema.string(),
    responsePath: schema.string(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.required': 'Customer id is required',
    'screen.required': 'Screen is required',
    'fieldName.required': 'Field name is required',
    'responsePath.required': 'Response path is required',
  };
}
