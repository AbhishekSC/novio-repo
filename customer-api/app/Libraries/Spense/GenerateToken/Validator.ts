import { rules, schema } from '@ioc:Adonis/Core/Validator';

import Utils from 'App/Utils/Utils';
import { SpenseJourneyTypeEnum } from 'Contracts/enums/SpenseCommon';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    mobile: schema.string({ trim: true }, [rules.maxLength(10)]),
    sbmEmail: schema.string({ trim: true }, [rules.email()]),
    customerCode: schema.string({ trim: true }),
    module: schema.string({ trim: true }),
    redirectUrl: schema.string.optional({ trim: true }, [rules.url()]),
    journeyType: schema.enum(Object.values(SpenseJourneyTypeEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
