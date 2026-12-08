import { rules, schema } from '@ioc:Adonis/Core/Validator';

import Utils from 'App/Utils/Utils';
import { CustomerEmploymentTypeEnum } from 'Contracts/enums/Customer';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    mobile: schema.number([rules.phone()]),
    pan: schema.string.optional({ trim: true }, [rules.pan({ individualOnly: true })]),
    pincode: schema.number.optional([rules.pincode()]),
    fullName: schema.string({ trim: true }, [rules.name({ maxLength: 150 })]),
    lastName: schema.string({ trim: true }, [rules.name({ maxLength: 23 })]),
    code: schema.string.optional({ trim: true }),
    employmentType: schema.enum.optional(Object.values(CustomerEmploymentTypeEnum)),
    netMonthlySalary: schema.number.optional([rules.range(0, 99_99_999)]),
    annualIncome: schema.number.optional([rules.range(0, 99_99_99_999)]),
    subStatus: schema.string.optional({ trim: true }),
    referrer: schema.string.optional({ trim: true }),
    utmSource: schema.string.optional({ trim: true }),
    utmCampaign: schema.string.optional({ trim: true }),
    utmMeta: schema.object.optional().members({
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
    }),
    organizationCode: schema.string.optional({ trim: true }),
    email: schema.string({ trim: true }),
    status: schema.string.optional({ trim: true }),
    creditCardVariant: schema.string.optional({ trim: true }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));
}
