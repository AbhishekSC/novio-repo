import { schema } from '@ioc:Adonis/Core/Validator';

import Utils from 'App/Utils/Utils';
import { CredilioGildStatusEnum } from 'Contracts/enums/SbmSpense';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    applicationId: schema.number(),
    data: schema.object().members({
      current: schema.enum(Object.values(CredilioGildStatusEnum)),
      subStatus: schema.string.nullableAndOptional(),
      bankApplicationReferenceNo: schema.string.optional(),
      cardIssuedDate: schema.string.optional(),
      spenseCreatedAt: schema.string.optional(),
      canUpdateLeadStatus: schema.boolean(),
      utmReferrer: schema.string.optional(),
      utmSource: schema.string.optional(),
      utmCampaign: schema.string.optional(),
      aadhaarExpiryDate: schema.string.optional(),
      fdApplicationFlow: schema.string.optional(),
      fdAmount: schema.number.optional(),
      isSbmVisaMigrationUser: schema.boolean.optional(),
      remark: schema.string.optional({ trim: true }),
    }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'applicationId.required': 'Application Id is required',
    'data.current.required': 'Status is required',
  };
}
