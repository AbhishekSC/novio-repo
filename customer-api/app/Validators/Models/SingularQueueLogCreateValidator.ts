import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { SingularEventEnum } from 'App/Libraries/Singular/contract/enums';
import SingularQueueLog from 'App/Models/SingularQueueLog';

export default class SingularQueueLogCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.number.optional([rules.unique({ table: SingularQueueLog.table, column: 'id' })]),
    step: schema.enum.optional(Object.values(SingularEventEnum)),
    params: schema.object().anyMembers(),
    sent: schema.boolean.optional(),
    sentAt: schema.date.optional(),
    error: schema.boolean.optional(),
    errorAt: schema.date.optional(),
    errorDetails: schema.string.optional(),
    retryCount: schema.number.optional(),
    remark: schema.string.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    step: 'Please provide valid step name',
    params: 'Please provide valid params',
  };
}
