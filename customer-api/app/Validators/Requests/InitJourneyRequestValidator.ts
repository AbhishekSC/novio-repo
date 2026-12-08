import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class InitJourneyRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    hash: schema.string({ trim: true }),
    deviceId: schema.string.optional({ trim: true }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'hash.required': 'Hash is required',
  };
}
