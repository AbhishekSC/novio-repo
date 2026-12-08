import { schema } from '@ioc:Adonis/Core/Validator';

import Utils from 'App/Utils/Utils';
import { ValuePackSortEnum } from 'Contracts/enums/ValuePack';

export default class ValuePackListRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    grouped: schema.boolean(),
    categories: schema.array.optional().members(schema.string({ trim: true })),
    sort: schema.enum.optional(Object.values(ValuePackSortEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'grouped.required': 'grouped value is required',
    'sort.enum': 'Please provide valid sort',
  };
}
