import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class CustomerNovioScoreHistoryUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number.optional(),
    scoreHistory: schema.object.optional().members({
      data: schema.array().members(
        schema.object().members({
          month: schema.number(),
          year: schema.number(),
          score: schema.number(),
          order: schema.number(),
          isCurrent: schema.boolean.optional(),
          isTarget: schema.boolean.optional(),
        }),
      ),
    }),
    target: schema.object.optional().members({
      month: schema.number(),
      year: schema.number(),
      score: schema.number(),
    }),
    isActive: schema.boolean.optional(),
    isAchieved: schema.boolean.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
