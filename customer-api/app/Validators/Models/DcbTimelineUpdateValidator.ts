import { schema } from '@ioc:Adonis/Core/Validator';

import Utils from 'App/Utils/Utils';
import { DcbSpenseEventCategoryEnum } from 'Contracts/enums/DcbSpense';

export default class DcbTimelineUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    eventName: schema.string.optional(),
    status: schema.string.optional(),
    subStatus: schema.string.nullableAndOptional(),
    isSummaryProcessed: schema.boolean.optional(),
    eventCategory: schema.enum.optional(Object.values(DcbSpenseEventCategoryEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'eventCategory.enum': 'Please enter a valid event category',
  };
}
