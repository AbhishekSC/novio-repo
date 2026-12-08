import { schema } from '@ioc:Adonis/Core/Validator';
import { RewardMilestoneTierEnum } from 'App/Models/RewardMilestone';
import Utils from 'App/Utils/Utils';

export default class RewardMilestoneUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number.optional(),
    tier: schema.enum.optional(Object.values(RewardMilestoneTierEnum)),
    isPromoCoinsAdded: schema.boolean.optional(),
    isCompleted: schema.boolean.optional(),
    milestoneCreationDate: schema.date.optional(),
    milestones: schema.object().members({
      data: schema.array().members(
        schema.object().members({
          target: schema.number(),
          reward: schema.number(),
          isBonusGranted: schema.boolean.optional(),
          awaitingRewardServiceAck: schema.boolean.optional(),
        }),
      ),
    }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'tier.enum': 'Invalid milestone tier value',
    'milestones.data.array': 'Milestones Data must be an array',
    'milestones.data.*.target.required': 'Each milestone must have target',
    'milestones.data.*.reward.required': 'Each milestone must have reward',
  };
}
