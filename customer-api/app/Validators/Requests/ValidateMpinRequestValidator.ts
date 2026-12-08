import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class ValidateMpinRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    isMpinCorrect: schema.boolean(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'isMpinCorrect.required': 'isMpinCorrect is required',
  };
}
