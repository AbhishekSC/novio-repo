import { schema } from '@ioc:Adonis/Core/Validator';
import { AttributionSourceEnum } from 'Contracts/enums/AppsFlyer';
import Utils from 'App/Utils/Utils';

export default class SbmSingularAttributionHistoryCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number(),
    utmSource: schema.string.optional({ trim: true }),
    utmCampaign: schema.string.optional({ trim: true }),
    referrer: schema.string.optional({ trim: true }),
    assignmentDate: schema.date(),
    source: schema.enum.optional(Object.values(AttributionSourceEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.required': 'Customer id is required',
    'assignmentDate.required': 'Assignment date is required',
  };
}
