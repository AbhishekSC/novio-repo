import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class CustomerNovioScoreHistoryCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number(),
    scoreHistory: schema.object().members({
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
    target: schema.object().members({
      month: schema.number(),
      year: schema.number(),
      score: schema.number(),
    }),
    isActive: schema.boolean.optional(),
    isAchieved: schema.boolean.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.required': 'Customer id is required',
    'scoreHistory.required': 'Score history is required',
    'scoreHistory.data.required': 'Score history data is required',
    'target.required': 'Target is required',
    'target.month.required': 'Target month is required',
    'target.year.required': 'Target year is required',
    'target.score.required': 'Target score is required',
  };
}
