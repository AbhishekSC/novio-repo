import { rules, schema } from '@ioc:Adonis/Core/Validator';

import Utils from 'App/Utils/Utils';
import { RewardsTransactionHistoryStatusFilterEnum } from 'Contracts/enums/Vouchers';

export default class RewardsTransactionHistoryRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    page: schema.number.optional([rules.range(1, 999999)]),
    limit: schema.number.optional([rules.unsigned()]),
    status: schema.enum.optional(Object.values(RewardsTransactionHistoryStatusFilterEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'page.range': 'Page must be greater then 0',
    'status.enum': 'Please Enter a valid status',
  };
}
