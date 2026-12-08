import { schema } from '@ioc:Adonis/Core/Validator';
import { RewardMilestoneTierEnum } from 'App/Models/RewardMilestone';
import Utils from 'App/Utils/Utils';

export default class RewardMilestoneCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number(),
    tier: schema.enum(Object.values(RewardMilestoneTierEnum)),
    isPromoCoinsAdded: schema.boolean(),
    isCompleted: schema.boolean(),
    milestoneCreationDate: schema.date(),
    milestones: schema.object().members({
      data: schema.array().members(
        schema.object().members({
          target: schema.number(),
          reward: schema.number(),
          isBonusGranted: schema.boolean.optional(),
        }),
      ),
    }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.required': 'Customer ID is required',
    'tier.required': 'Milestone Tier is required',
    'tier.enum': 'Invalid milestone tier value',
    'isPromoCoinsAdded.required': 'Promo Coins status is required',
    'isCompleted.required': 'Completion status is required',
    'milestones.required': 'Milestones are required',
    'milestones.data.array': 'Milestones must be an array',
    'milestones.data.*.target.required': 'Each milestone must have target',
    'milestones.data.*.reward.required': 'Each milestone must have target',
  };
}
