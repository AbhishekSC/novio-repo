import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class CreateOrUpdateCredilioUserRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    isFiltered: schema.boolean(),
    utmApplyFor: schema.string.optional({ trim: true }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'isFiltered.required': 'Please specify that filter is applied or not',
  };
}
