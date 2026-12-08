import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class DcbBurnRewardsRowUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    entityId: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
    customerId: schema.number.optional(),
    rewardBurn: schema.number.optional(),
    burnDate: schema.date.optional(),
    rewardTransactionId: schema.number.optional(),
    customerRewardId: schema.number.optional(),
    bookingTransactionId: schema.number.optional(),
    fileLogId: schema.number.optional(),
    includedInFile: schema.boolean.optional(),
    includedAt: schema.date.optional(),
    uploadedToSftp: schema.boolean.optional(),
    uploadedAt: schema.date.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'entityId.maxLength': 'Entity ID cannot exceed 100 characters',
  };
}
