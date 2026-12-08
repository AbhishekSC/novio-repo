import { schema, rules } from '@ioc:Adonis/Core/Validator';
import { CustomerUpiAccountTypeEnum } from 'Contracts/enums/OliveUpi';
import Utils from '../../Utils/Utils';

export default class CustomerUpiAccountUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    vpa: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
    accountType: schema.string.optional({ trim: true }, [rules.maxLength(20)]),
    type: schema.enum.optional(Object.values(CustomerUpiAccountTypeEnum)),
    isPrimary: schema.boolean.optional(),
    isNovioCard: schema.boolean.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'type.enum': 'Enter a valid account type',
  };
}
