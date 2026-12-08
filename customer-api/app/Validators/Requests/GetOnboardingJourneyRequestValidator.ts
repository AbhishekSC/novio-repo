import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class GetOnboardingJourneyRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    journeyType: schema.string.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
