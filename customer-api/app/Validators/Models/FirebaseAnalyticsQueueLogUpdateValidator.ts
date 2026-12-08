import { schema, rules } from '@ioc:Adonis/Core/Validator';
import { FirebaseAnalyticsEventEnum } from 'App/Libraries/Firebase/Analytics/contract/enums';
import Customer from 'App/Models/Customer';
import Utils from 'App/Utils/Utils';

export default class FirebaseAnalyticsQueueLogUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number.optional([rules.exists({ table: Customer.table, column: 'id' })]),
    step: schema.enum.optional(Object.values(FirebaseAnalyticsEventEnum)),
    params: schema.object.optional().anyMembers(),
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
    'customerId.exists': 'Please provide valid customerId',
    'step.enum': 'Please provide valid step name',
  };
}
