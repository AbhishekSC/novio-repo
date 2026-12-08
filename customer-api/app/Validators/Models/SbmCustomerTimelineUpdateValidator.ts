import { schema } from '@ioc:Adonis/Core/Validator';

import Utils from 'App/Utils/Utils';
import { CredilioGildStatusEnum } from 'Contracts/enums/SbmSpense';

export default class SbmCustomerTimelineUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    status: schema.enum.optional(Object.values(CredilioGildStatusEnum)),
    subStatus: schema.string.optional(),
    meta: schema.object.optional().anyMembers(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'status.enum': 'Please enter a valid status',
    'subStatus.enum': 'Please enter a valid sub status',
  };
}
