import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import CleverTapQueueLog from 'App/Models/CleverTapQueueLog';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';

export default class CleverTapQueueLogCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.number.optional([rules.unique({ table: CleverTapQueueLog.table, column: 'id' })]),
    step: schema.enum(Object.values(CleverTapEventEnum)),
    params: schema.object().anyMembers(),
    sent: schema.boolean.optional(),
    sentAt: schema.date.optional(),
    responseRaw: schema.string.optional(),
    response: schema.object.optional().anyMembers(),
    error: schema.boolean.optional(),
    errorAt: schema.date.optional(),
    errorDetails: schema.string.optional(),
    retryCount: schema.number.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    step: 'Please provide valid step name',
    params: 'Please provide valid params',
  };
}
