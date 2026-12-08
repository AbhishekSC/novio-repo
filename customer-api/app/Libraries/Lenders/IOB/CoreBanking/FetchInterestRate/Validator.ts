import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    requestUuid: schema.string({ trim: true }, [rules.minLength(16), rules.maxLength(32)]),
    channelId: schema.string({ trim: true }, [rules.minLength(3), rules.maxLength(10)]),
    cifId: schema.string({ trim: true }, [rules.minLength(1), rules.maxLength(50)]),
    crncyCode: schema.string({ trim: true }, [rules.minLength(1), rules.maxLength(3)]),
    amountValue: schema.string({ trim: true }, [rules.minLength(1), rules.maxLength(19)]),
    depositPeriodDays: schema.string.optional({ trim: true }, [rules.maxLength(10)]),
    depositPeriodMonths: schema.string.optional({ trim: true }, [rules.maxLength(10)]),
    schmCode: schema.string({ trim: true }, [rules.minLength(1), rules.maxLength(5)]),
    tblCode: schema.string.optional({ trim: true }, [rules.minLength(5)]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
