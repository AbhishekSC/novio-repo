import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    appInstanceId: schema.string({ trim: true }),
    nonPersonalizedAds: schema.boolean.optional(),
    timestampMicros: schema.number.optional(),
    userId: schema.string.optional({ trim: true }),
    events: schema.object.optional().anyMembers(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'events.required': 'Event is required',
    'appInstanceId.required': 'App instance ID is required',
  };
}
