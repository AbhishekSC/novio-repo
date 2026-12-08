import { schema } from '@ioc:Adonis/Core/Validator';
import { PersonalLoanLeadStatusEnum } from 'Contracts/enums/PersonalLoan';
import Utils from 'App/Utils/Utils';

export default class PersonalLoanLeadUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    status: schema.enum.optional(Object.values(PersonalLoanLeadStatusEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'status.enum': 'Please provide a valid status',
  };
}
