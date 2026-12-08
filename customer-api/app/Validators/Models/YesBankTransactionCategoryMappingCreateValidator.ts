import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class YesBankTransactionCategoryMappingCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    code: schema.string(),
    description: schema.string(),
    type: schema.string(),
    icon: schema.string(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'code.required': 'Code is required',
    'description.required': 'Description is required',
    'type.required': 'Type is required',
    'icon.required': 'Icon is required',
  };
}
