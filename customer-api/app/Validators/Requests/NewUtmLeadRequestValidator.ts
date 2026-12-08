import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class NewUtmLeadRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    creditCardMasterId: schema.string({ trim: true }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'creditCardMasterId.required': 'Credit card id is required',
  };
}
