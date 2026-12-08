import { rules, schema } from '@ioc:Adonis/Core/Validator';
import { ReviewEntityNameEnum } from 'App/Models/CustomerReview';
import Utils from 'App/Utils/Utils';

export default class CustomerReviewRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    entityName: schema.enum(Object.values(ReviewEntityNameEnum)),
    entityId: schema.string(),
    rating: schema.number([rules.range(1, 5)]),
    comment: schema.string.optional([rules.maxLength(500)]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'entityName.required': 'Entity name is required',
    'entityName.enum': 'Please provide a valid entity name',
    'entityId.required': 'Entity Id is required',
    'rating.required': 'Rating is required',
    'rating.range': 'Rating range should be between {{ options.start }} to {{ options.stop }}',
    'comment.maxLength': 'Comment can not be longer than {{ options.maxLength }} characters',
  };
}
