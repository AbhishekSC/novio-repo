import { schema } from '@ioc:Adonis/Core/Validator';

import Utils from 'App/Utils/Utils';
import { LenderEnum } from 'Contracts/enums/Lender';

export default class BureauLenderMappingUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    bankName: schema.string.optional({ trim: true }),
    lenderId: schema.enum.optional(Object.values(LenderEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
