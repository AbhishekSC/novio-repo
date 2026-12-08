import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { VelocityLevelEnum, VelocityReasonEnum, VelocityTimeframeEnum } from 'Contracts/enums/Rewards';

export default class RewardsVelocityLogCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number(),
    voucherId: schema.string(),
    level: schema.enum(Object.values(VelocityLevelEnum)),
    timeframe: schema.enum(Object.values(VelocityTimeframeEnum)),
    reason: schema.enum(Object.values(VelocityReasonEnum)),
    count: schema.number.optional(),
    limit: schema.number.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.required': 'Customer id is required',
    'voucherId.required': 'Voucher id is required',
    'level.required': 'Level id is required',
    'reason.required': 'Reason id is required',
    'timeframe.required': 'Timeframe id is required',
    'level.enum': 'Enter a valid level',
    'reason.enum': 'Enter a valid reason',
    'timeframe.enum': 'Enter a valid timeframe',
  };
}
