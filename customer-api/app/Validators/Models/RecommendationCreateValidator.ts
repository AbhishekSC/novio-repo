import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Customer from 'App/Models/Customer';
import Recommendation from 'App/Models/Recommendation';
import Utils from 'App/Utils/Utils';
import { CreditCardSubProductEnum, ProductEnum } from 'Contracts/enums/ProductEnum';

export default class RecommendationCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number([
      rules.exists({ table: Customer.table, column: 'id' }),
      rules.unique({
        table: Recommendation.table,
        column: 'customer_id',
        where: { product_id: this.data.productId },
      }),
    ]),
    productId: schema.enum(Object.values(ProductEnum)),
    recommendation: schema.object().members({
      list: schema.array().members(
        schema.object.optional().members({
          creditCardMasterId: schema.string(),
          subProductId: schema.enum.optional(Object.values(CreditCardSubProductEnum)),
          productCode: schema.string.optional(),
        }),
      ),
    }),
    notRecommendedList: schema.object().anyMembers(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.required': 'Customer id is required',
    'customerId.exists': 'Please provide a valid customer id',
    'customerId.unique': 'Customer id is already in use',
    'productId.required': 'Product id is required',
    'productId.enum': 'Enter a valid product id',
    'recommendation.required': 'Recommendation data is required',
    'recommendation.list.required': 'List in recommendation is required',
    'recommendation.list.*.creditCardMasterId.required':
      'Please provide a credit card master id for each recommendation',
    'recommendation.list.*.subProductId.enum': 'Please Enter valid sub product id',
  };
}
