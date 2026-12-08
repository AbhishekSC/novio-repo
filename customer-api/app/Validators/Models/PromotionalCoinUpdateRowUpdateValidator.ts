import { rules, schema } from '@ioc:Adonis/Core/Validator';
import PromotionalCoinQueueLog from 'App/Models/PromotionalCoinQueueLog';
import Utils from 'App/Utils/Utils';

export default class PromotionalCoinUpdateRowUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    logId: schema.number.optional([rules.exists({ table: PromotionalCoinQueueLog.table, column: 'id' })]),
    source: schema.string.optional({ trim: true }),
    customerCode: schema.string.optional({ trim: true }),
    mobileNumber: schema.string.optional({ trim: true }),
    rewardPoints: schema.string.optional({ trim: true }),
    endDate: schema.string.optional({ trim: true }),
    displayMessage: schema.string.optional({ trim: true }),
    success: schema.boolean.optional(),
    error: schema.boolean.optional(),
    response: schema.string.optional(),
    awaitingRewardServiceAck: schema.boolean.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'logId.exists': 'Enter a valid log id',
  };
}
