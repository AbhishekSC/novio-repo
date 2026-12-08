import { schema } from '@ioc:Adonis/Core/Validator';

import Utils from 'App/Utils/Utils';

export default class CreditCardUserRetentionRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    description: schema.string(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'description.required': `Description is required`,
  };
}
