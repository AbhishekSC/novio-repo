import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    applicationId: schema.number(),
    data: schema.object().members({
      utmReferrer: schema.string.optional({ trim: true }),
      utmSource: schema.string.optional({ trim: true }),
      utmCampaign: schema.string.optional({ trim: true }),
      organizationCode: schema.string.optional(),
    }),
    meta: schema.object.optional().members({
      trackerName: schema.string.optional(),
      campaignName: schema.string.optional(),
      subCampaignId: schema.string.optional(),
      subCampaignName: schema.string.optional(),
      publisherId: schema.string.optional(),
      subPulisherId: schema.string.optional(),
      eventSource: schema.string.optional(),
      partner: schema.string.optional(),
      mediaSource: schema.string.optional(),
      channel: schema.string.optional(),
      campaignId: schema.string.optional(),
      campaignType: schema.string.optional(),
      siteId: schema.string.optional(),
      campaign: schema.string.optional(),
      afAd: schema.string.optional(),
      afCId: schema.string.optional(),
      afAdId: schema.string.optional(),
      afAdset: schema.string.optional(),
      afChannel: schema.string.optional(),
      afAdsetId: schema.string.optional(),
      advertisingId: schema.string.optional(),
      isRetargeting: schema.boolean.optional(),
      lastUpdatedAt: schema.string.optional(),
    }),
    canUpdateUtmFields: schema.boolean(),
    isSameAttributionSource: schema.boolean(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'applicationId.required': 'Application Id is required',
    'data.required': 'Data is required',
  };
}
