import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class IobNameOnCardRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    nameOnCard: schema.string({ trim: true }, [
      rules.alpha({ allow: ['space'] }),
      rules.minLength(2),
      rules.maxLength(19),
    ]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'nameOnCard.required': 'Name on card is required',
    'nameOnCard.alpha': 'Name on card must only contain letters and spaces',
    'nameOnCard.minLength': 'Name on card must be at least 2 characters',
    'nameOnCard.maxLength': 'Name on card cannot exceed 19 characters',
  };
}
