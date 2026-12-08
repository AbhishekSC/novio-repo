import { schema, rules } from '@ioc:Adonis/Core/Validator';
import MilestoneResetQueueLog from 'App/Models/MilestoneResetQueueLog';
import Utils from 'App/Utils/Utils';

export default class MilestoneResetQueueLogCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.number.optional([rules.unique({ table: MilestoneResetQueueLog.table, column: 'id' })]),
    customerId: schema.number(),
    processed: schema.boolean.optional(),
    processedAt: schema.date.optional(),
    error: schema.boolean.optional(),
    errorAt: schema.date.optional(),
    errorDetails: schema.string.optional(),
    retryCount: schema.number.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.required': 'Customer id is required',
    'customerId.exists': 'Please provide a valid customer id',
  };
}
