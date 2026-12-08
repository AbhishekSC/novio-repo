import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class ValuePackFaqRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    groupId: schema.string.optional([rules.requiredIfNotExists('valuePackId')]),
    valuePackId: schema.string.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'groupId.requiredIfNotExists': 'Either value pack Id or group Id is required',
  };
}
