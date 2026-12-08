import { rules, schema } from '@ioc:Adonis/Core/Validator';
import ReferEarnCoinsProcessQueueLog from 'App/Models/ReferEarnCoinsProcessQueueLog';
import Utils from 'App/Utils/Utils';

export default class ReferEarnCoinsProcessQueueLogCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.number.optional([rules.unique({ table: ReferEarnCoinsProcessQueueLog.table, column: 'id' })]),
    customerId: schema.number(),
    referralEarnTransactionId: schema.number(),
    processed: schema.boolean.optional(),
    processedAt: schema.date.optional(),
    error: schema.boolean.optional(),
    errorAt: schema.date.optional(),
    errorDetails: schema.string.optional({ trim: true }),
    retryCount: schema.number.optional(),
    params: schema.object.optional().anyMembers(),
    remarks: schema.string.optional({ trim: true }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.required': 'Customer id is required',
    'customerId.exists': 'Please provide a valid customer id',
    'referEarnCampaignId.required': 'Refer earn campaign id is required',
    'referEarnCampaignId.exists': 'Please provide a valid refer earn campaign id',
  };
}
