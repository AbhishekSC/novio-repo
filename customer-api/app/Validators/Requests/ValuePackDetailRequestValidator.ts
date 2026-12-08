import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class ValuePackDetailRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    valuePackId: schema.string.optional([rules.requiredIfNotExists('groupId')]),
    groupId: schema.string.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'valuePackId.requiredIfNotExists': 'Either value pack Id or group Id is required',
  };
}
