import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { DcbCustomerSummaryTimelineEnum } from 'Contracts/enums/DcbSpense';

export default class CustomerDcbSummaryTimelineRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    timelineType: schema.enum(Object.values(DcbCustomerSummaryTimelineEnum)),
    page: schema.number.optional(),
    limit: schema.number.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'timelineType.required': 'Timeline type is required',
    'timelineType.enum': 'Enter a valid Timeline Type',
  };
}
