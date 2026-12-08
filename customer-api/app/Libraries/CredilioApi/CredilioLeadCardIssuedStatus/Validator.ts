import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    leadIds: schema.array().members(schema.number()),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'leadIds.required': 'Lead IDs are required',
    'leadIds.array': 'Lead IDs must be an array',
    'leadIds.*.number': 'Each lead ID must be a number',
  };
}
