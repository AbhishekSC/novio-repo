import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class SbmUserRetentionBatchUpdateRowValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerCode: schema.string({ trim: true }),
    srNumber: schema.string({ trim: true }),
    description: schema.string({ trim: true }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerCode.required': 'Customer Code is required',
    'srNumber.required': 'SR No is required',
    'description.required': 'Description is required',
  };
}
