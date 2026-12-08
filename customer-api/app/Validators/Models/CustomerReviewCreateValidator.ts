import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Customer from 'App/Models/Customer';
import { ReviewEntityNameEnum } from 'App/Models/CustomerReview';
import CustomerValuePack from 'App/Models/CustomerValuePack';
import Utils from 'App/Utils/Utils';

export default class CustomerReviewCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.number.optional([rules.unique({ table: CustomerValuePack.table, column: 'id' })]),
    customerId: schema.number([rules.exists({ table: Customer.table, column: 'id' })]),
    entityName: schema.enum(Object.values(ReviewEntityNameEnum)),
    entityId: schema.string(),
    rating: schema.number([rules.range(1, 5)]),
    comment: schema.string.optional([rules.maxLength(500)]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'id.unique': 'Id is already in use',
    'customerId.required': 'Customer Id is required',
    'customerId.exists': 'Please provide a valid customer id',
    'entityName.required': 'Entity name is required',
    'entityName.enum': 'Please provide a valid entity name',
    'entityId.required': 'Entity Id is required',
    'rating.required': 'Rating is required',
    'rating.range': 'Rating range should be between {{ options.start }} to {{ options.stop }}',
    'comment.maxLength': 'Comment can not be longer that {{ options.maxLength }} characters',
  };
}
