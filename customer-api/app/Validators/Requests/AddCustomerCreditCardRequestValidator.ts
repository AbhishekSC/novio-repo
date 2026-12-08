import { schema } from '@ioc:Adonis/Core/Validator';

import Utils from 'App/Utils/Utils';
import { LenderEnum } from 'Contracts/enums/Lender';

export default class AddCustomerCreditCardRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    lenderId: schema.enum(Object.values(LenderEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'lenderId.required': `LenderId id required`,
    'lenderId.enum': `Please provide valid lenderId`,
  };
}
