import { schema } from '@ioc:Adonis/Core/Validator';

import Utils from 'App/Utils/Utils';
import { DcbCustomerStatusEnum } from 'Contracts/enums/DcbSpense';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    applicationId: schema.number(),
    data: schema.object().members({
      current: schema.enum(Object.values(DcbCustomerStatusEnum)),
      subStatus: schema.string.optional(),
      bankApplicationReferenceNo: schema.string.optional(),
      cardIssuedDate: schema.string.optional(),
      spenseCreatedAt: schema.string.optional(),
      canUpdateLeadStatus: schema.boolean(),
      aadhaarExpiryDate: schema.string.optional(),
      fdApplicationFlow: schema.string.optional(),
      fdAmount: schema.number.optional(),
      remark: schema.string.optional({ trim: true }),
    }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'applicationId.required': 'Application Id is required',
    'data.current.required': 'Status is required',
  };
}
