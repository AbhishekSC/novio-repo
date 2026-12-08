import { schema, rules } from '@ioc:Adonis/Core/Validator';
import CustomerReview from 'App/Models/CustomerReview';
import { ValuePackSectionEnum } from 'App/Models/ValuePackSection';
import Utils from 'App/Utils/Utils';

export default class CustomerReviewCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.number.optional([rules.unique({ table: CustomerReview.table, column: 'id' })]),
    sectionName: schema.enum(Object.values(ValuePackSectionEnum)),
    isActive: schema.boolean(),
    meta: schema.object.nullableAndOptional().anyMembers(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'id.unique': 'Id is already in use',
    'sectionName.required': 'Section Name is required',
    'sectionName.enum': 'Please provide valid section name',
    'isActive.required': 'Can Display is required',
  };
}
