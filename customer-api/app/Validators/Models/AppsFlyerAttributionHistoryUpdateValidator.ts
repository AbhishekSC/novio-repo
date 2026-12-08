import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { AttributionSourceEnum } from 'Contracts/enums/AppsFlyer';
import { LenderEnum } from 'Contracts/enums/Lender';

export default class AppsFlyerAttributionHistoryUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number.optional(),
    lenderId: schema.enum.optional(Object.values(LenderEnum)),
    utmSource: schema.string.optional({ trim: true }),
    utmCampaign: schema.string.optional({ trim: true }),
    referrer: schema.string.optional({ trim: true }),
    assignmentDate: schema.date.optional(),
    source: schema.enum.optional(Object.values(AttributionSourceEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'lenderId.enum': 'Enter a valid lender id',
    'source.enum': 'Enter a valid source',
  };
}
