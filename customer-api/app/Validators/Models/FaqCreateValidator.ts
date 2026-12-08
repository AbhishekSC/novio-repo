import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Faq, { FaqEntityNameEnum } from 'App/Models/Faq';
import Utils from 'App/Utils/Utils';

export default class FaqCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.number.optional([rules.unique({ table: Faq.table, column: 'id' })]),
    entityName: schema.enum(Object.values(FaqEntityNameEnum)),
    entityId: schema.string.optional(),
    question: schema.string({ trim: true }, [rules.maxLength(200)]),
    answer: schema.string([rules.maxLength(4000)]),
    order: schema.number(),
    isActive: schema.boolean(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'id.unique': 'Id is already in use',
    'entityName.required': 'Entity name is required',
    'entityName.enum': 'Please provide a valid entity name',
    'question.required': 'Title is required',
    'question.maxLength': 'Title can be max {{ options.maxLength }} characters long',
    'answer.required': 'Answer is required',
    'answer.maxLength': 'Answer can be max {{ options.maxLength }} characters long',
    'order.required': 'Order is required',
    'isActive.required': 'isActive is required',
  };
}
