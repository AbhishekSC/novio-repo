import { schema } from '@ioc:Adonis/Core/Validator';

import Utils from 'App/Utils/Utils';
import { CustomerLeadSourceTypeEnum } from 'Contracts/enums/SbmSpense';

export default class UpdateSbmCustomerLeadIdRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerLeadId: schema.number(),
    mobile: schema.number(),
    source: schema.enum.optional(Object.values(CustomerLeadSourceTypeEnum)),
    organizationName: schema.string.optional(),
    channelName: schema.string.optional(),
    assignedAdvisor: schema.string.optional(),
    advisorCode: schema.string.optional(),
    utmSource: schema.string.optional(),
    utmCampaign: schema.string.optional(),
    referrer: schema.string.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'mobile.required': 'Mobile number is required',
    'mobile.number': 'Mobile must be a valid number',
    'customerLeadId.required': 'Customer Lead Id is required',
  };
}
