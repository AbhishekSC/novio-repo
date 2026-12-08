import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { CleverTapTypeEnum } from '../contract/enums';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    profiles: schema.array().members(
      schema.object().members({
        type: schema.enum.optional(Object.values(CleverTapTypeEnum)),
        timestamp: schema.number(),
        identity: schema.string({ trim: true }, [rules.maxLength(20)]),
        profileData: schema.object.optional().anyMembers(),
      }),
    ),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
