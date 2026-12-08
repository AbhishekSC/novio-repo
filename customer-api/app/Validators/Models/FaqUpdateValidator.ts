import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class FaqCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    question: schema.string.optional({ trim: true }, [rules.maxLength(200)]),
    answer: schema.string.optional([rules.maxLength(4000)]),
    order: schema.number.optional(),
    isActive: schema.boolean.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'question.maxLength': 'Title can be max {{ options.maxLength }} characters long',
    'answer.maxLength': 'Answer can be max {{ options.maxLength }} characters long',
  };
}
