import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { NovioScoreTransactionHistoryStatusEnum } from 'Contracts/enums/NovioScore';

export default class NovioScoreTransactionHistoryRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    page: schema.number(),
    limit: schema.number.optional(),
    status: schema.enum.optional(Object.values(NovioScoreTransactionHistoryStatusEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'page.required': 'Page number is required',
    'status.enum': `Status must be one of the following values: ${Object.values(
      NovioScoreTransactionHistoryStatusEnum,
    ).join(', ')}`,
  };
}
