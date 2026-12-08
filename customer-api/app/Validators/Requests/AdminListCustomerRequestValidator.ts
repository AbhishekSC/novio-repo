import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { CustomerOnboardingDisplayStatusEnum } from 'Contracts/enums/Admin';

export default class AdminCustomerListRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    from: schema.date.optional({ format: 'yyyy-MM-dd' }),
    to: schema.date.optional({ format: 'yyyy-MM-dd' }),
    mobile: schema.number.optional([rules.phone()]),
    status: schema.enum(Object.values(CustomerOnboardingDisplayStatusEnum)),
    page: schema.number.optional(),
    limit: schema.number.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'mobile.phone': 'Enter valid mobile',
    'status.required': 'Onboarding status is required',
    'status.enum': 'Enter valid onboarding status',
  };
}
