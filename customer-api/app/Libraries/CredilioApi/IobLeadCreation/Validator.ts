import { rules, schema } from '@ioc:Adonis/Core/Validator';

import Utils from 'App/Utils/Utils';
import { IobSubStatusDisplayMapping } from 'Contracts/constants/Iob';
import { IobStatusEnum } from 'Contracts/enums/Iob';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    mobile: schema.number([rules.phone()]),
    pan: schema.string.optional({ trim: true }, [rules.pan({ individualOnly: true })]),
    pincode: schema.number.optional([rules.pincode()]),
    fullName: schema.string({ trim: true }, [rules.name({ maxLength: 150 })]),
    lastName: schema.string({ trim: true }, [rules.name({ maxLength: 23 })]),
    code: schema.string.optional({ trim: true }),
    status: schema.enum.optional(Object.values(IobStatusEnum)),
    subStatus: schema.enum.nullableAndOptional(Object.values(IobSubStatusDisplayMapping)),
    referrer: schema.string.optional({ trim: true }),
    utmSource: schema.string.optional({ trim: true }),
    utmCampaign: schema.string.optional({ trim: true }),
    utmMeta: schema.object.optional().members({
      trackerName: schema.string.optional(),
      campaignName: schema.string.optional(),
      subCampaignId: schema.string.optional(),
      subCampaignName: schema.string.optional(),
      publisherId: schema.string.optional(),
      subPublisherId: schema.string.optional(),
      eventSource: schema.string.optional(),
      partner: schema.string.optional(),
      mediaSource: schema.string.optional(),
      channel: schema.string.optional(),
      campaignId: schema.string.optional(),
    }),
    organizationCode: schema.string.optional({ trim: true }),
    creditCardVariant: schema.string({ trim: true }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));
}
