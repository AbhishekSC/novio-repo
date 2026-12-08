import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class CustomerReviewUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    rating: schema.number.optional([rules.range(1, 5)]),
    comment: schema.string.optional([rules.maxLength(500)]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'rating.range': 'Rating range should be between {{ options.start }} to {{ options.stop }}',
    'comment.maxLength': 'Comment can not be longer that {{ options.maxLength }} characters',
  };
}
