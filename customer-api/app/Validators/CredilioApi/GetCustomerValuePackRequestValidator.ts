import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class GetCustomerValuePackRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    page: schema.number(),
    limit: schema.number(),
    from: schema.date.optional({ format: 'yyyy-MM-dd' }),
    to: schema.date.optional({ format: 'yyyy-MM-dd' }),
    utmOrgCode: schema.string(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'utmOrgCode.required': 'Organization code is required',
    'page.required': 'Page is required',
    'limit.required': 'Limit is required',
  };
}
