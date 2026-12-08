import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class DiscoverySessionUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    token: schema.string.optional({ trim: true }),
    deviceHash: schema.string.optional({ trim: true }),
    deviceId: schema.string.optional({ trim: true }),
    isRegistered: schema.boolean.optional(),
    customerId: schema.number.optional(),
    meta: schema.object.optional().anyMembers(),
    expiresAt: schema.date.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
