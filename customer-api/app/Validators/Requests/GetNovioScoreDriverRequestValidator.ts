import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { NovioScoreDriverEnum } from 'Contracts/enums/NovioScore';

export default class GetNovioScoreDriverRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    creditScoreDriver: schema.enum(Object.values(NovioScoreDriverEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'creditScoreDriver.enum': 'Invalid credit score driver',
    'creditScoreDriver.required': 'Credit score driver is required',
  };
}
