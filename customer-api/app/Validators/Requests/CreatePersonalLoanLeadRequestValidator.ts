import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { LenderEnum } from 'Contracts/enums/Lender';

export default class CreatePersonalLoanLeadRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    lenderId: schema.enum.optional(Object.values(LenderEnum)),
    customerCode: schema.string(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerCode.required': `Customer Code is required`,
  };
}
