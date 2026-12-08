import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class GetTimelineAndCommentRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.number(),
    page: schema.number.optional(),
    limit: schema.number.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'id.required': 'ID is required',
  };
}
