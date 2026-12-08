import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { CreditCardSubProductEnum } from 'Contracts/enums/ProductEnum';

export default class RecommendationUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    recommendation: schema.object().members({
      list: schema.array().members(
        schema.object.optional().members({
          creditCardMasterId: schema.string(),
          subProductId: schema.enum.optional(Object.values(CreditCardSubProductEnum)),
          productCode: schema.string.optional(),
        }),
      ),
    }),
    notRecommendedList: schema.object.optional().anyMembers(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'recommendation.required': 'Recommendation data is required',
    'recommendation.list.required': 'List in recommendation is required',
    'recommendation.list.*.creditCardMasterId.required':
      'Please provide a credit card master id for each recommendation',
    'recommendation.list.*.subProductId.enum': 'Please Enter valid sub product id',
  };
}
