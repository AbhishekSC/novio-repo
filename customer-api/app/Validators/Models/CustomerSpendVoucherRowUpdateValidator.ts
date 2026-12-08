import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class CustomerSpendVoucherRowUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerCode: schema.string.optional({ trim: true }, [rules.maxLength(20)]),
    isQualified: schema.string.optional({ trim: true }, [rules.maxLength(5)]),
    voucherId: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
    benefitCode: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
    success: schema.boolean.optional(),
    error: schema.boolean.optional(),
    errorDetails: schema.string.optional({ trim: true }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerCode.maxLength': 'Customer code should not exceed {{ options.maxLength }} characters',
    'voucherId.maxLength': 'Voucher id should not exceed {{ options.maxLength }} characters',
    'benefitCode.maxLength': 'Benefit code should not exceed {{ options.maxLength }} characters',
  };
}
