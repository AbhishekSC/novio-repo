import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';

export default class CleverTapQueueLogUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    step: schema.enum.optional(Object.values(CleverTapEventEnum)),
    params: schema.object.optional().anyMembers(),
    sent: schema.boolean.optional(),
    sentAt: schema.date.optional(),
    remark: schema.string.optional(),
    responseRaw: schema.string.optional(),
    response: schema.object.optional().anyMembers(),
    error: schema.boolean.optional(),
    errorAt: schema.date.optional(),
    errorDetails: schema.string.optional(),
    retryCount: schema.number.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));
}
