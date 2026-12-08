import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { SpendVoucherFilterEnum } from 'Contracts/enums/SpendVoucher';

export default class CustomerSpendVoucherListRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    page: schema.number.optional([rules.range(1, 999999)]),
    limit: schema.number.optional([rules.unsigned()]),
    filter: schema.enum.optional(Object.values(SpendVoucherFilterEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'page.range': 'Page must be greater then 0',
    'filter.enum': 'Please provide valid filter',
  };
}
