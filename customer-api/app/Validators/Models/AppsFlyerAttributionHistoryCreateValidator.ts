import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { AttributionSourceEnum } from 'Contracts/enums/AppsFlyer';
import { LenderEnum } from 'Contracts/enums/Lender';

export default class AppsFlyerAttributionHistoryCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number(),
    lenderId: schema.enum.optional(Object.values(LenderEnum)),
    utmSource: schema.string.optional({ trim: true }),
    utmCampaign: schema.string.optional({ trim: true }),
    referrer: schema.string.optional({ trim: true }),
    assignmentDate: schema.date(),
    source: schema.enum.optional(Object.values(AttributionSourceEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.required': 'Customer id is required',
    'lenderId.enum': 'Enter a valid lender id',
    'assignmentDate.required': 'Assignment date is required',
    'source.enum': 'Enter a valid source',
  };
}
