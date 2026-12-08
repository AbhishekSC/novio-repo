import { schema } from '@ioc:Adonis/Core/Validator';

import Utils from 'App/Utils/Utils';
import { ReportTypeEnum } from 'Contracts/enums/CustomerCreditCard';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    type: schema.enum.optional(Object.values(ReportTypeEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
