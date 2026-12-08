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
    netMonthlySalary: schema.number.optional(),
    organizationCode: schema.string.optional({ trim: true }),
    annualIncome: schema.number.optional(),
    referrer: schema.string.optional({ trim: true }),
    utmSource: schema.string.optional({ trim: true }),
    utmCampaign: schema.string.optional({ trim: true }),
    utmMeta: schema.object.optional().anyMembers(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));
}
