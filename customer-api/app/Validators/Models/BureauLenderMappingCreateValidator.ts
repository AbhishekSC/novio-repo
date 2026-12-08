import { schema } from '@ioc:Adonis/Core/Validator';

import Utils from 'App/Utils/Utils';
import { LenderEnum } from 'Contracts/enums/Lender';

export default class BureauLenderMappingCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    bankName: schema.string({ trim: true }),
    lenderId: schema.enum(Object.values(LenderEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'bankName.required': 'Bank Name is required',
    'lenderId.required': 'Lender Id is required',
  };
}
