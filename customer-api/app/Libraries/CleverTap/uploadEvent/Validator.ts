import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { CleverTapTypeEnum } from '../contract/enums';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    type: schema.enum.optional(Object.values(CleverTapTypeEnum)),
    timestamp: schema.number(),
    identity: schema.string({ trim: true }, [rules.maxLength(20)]),
    eventName: schema.string({ trim: true }),
    eventData: schema.object.optional().anyMembers(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
