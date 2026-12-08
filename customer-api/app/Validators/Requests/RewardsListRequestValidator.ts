import { rules, schema } from '@ioc:Adonis/Core/Validator';

import Utils from 'App/Utils/Utils';
import { RewardsCategoryFilterEnum, RewardSortKeyEnum, RewardSortOrderEnum } from 'Contracts/enums/Rewards';

export default class RewardsListRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    categories: schema.array.optional().members(schema.enum(Object.values(RewardsCategoryFilterEnum))),
    sort: schema.array.optional().members(
      schema.object().members({
        key: schema.enum(Object.values(RewardSortKeyEnum)),
        order: schema.enum(Object.values(RewardSortOrderEnum)),
      }),
    ),
    page: schema.number.optional([rules.range(1, 999999)]),
    limit: schema.number.optional([rules.unsigned()]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'sort.*.key.required': 'Sort key is required',
    'sort.*.order.required': 'Sort order is required',
    'sort.*.order.enum': 'Please provide valid sort order',
    'page.range': 'Page must be greater then 0',
  };
}
