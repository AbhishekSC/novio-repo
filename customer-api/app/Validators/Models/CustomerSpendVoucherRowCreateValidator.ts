import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class CustomerSpendVoucherRowCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    logId: schema.number(),
    customerCode: schema.string({ trim: true }, [rules.maxLength(20)]),
    isQualified: schema.string({ trim: true }, [rules.maxLength(5)]),
    voucherId: schema.string({ trim: true }, [rules.maxLength(100)]),
    benefitCode: schema.string({ trim: true }, [rules.maxLength(100)]),
    success: schema.boolean.optional(),
    error: schema.boolean.optional(),
    errorDetails: schema.string.optional({ trim: true }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerCode.required': 'Customer code is required',
    'customerCode.maxLength': 'Customer code should not exceed {{ options.maxLength }} characters',
    'isQualified.required': 'Is qualified is required',
    'isQualified.maxLength': 'Is qualified should not exceed {{ options.maxLength }} characters',
    'voucherId.required': 'Voucher id is required',
    'voucherId.maxLength': 'Voucher id should not exceed {{ options.maxLength }} characters',
    'benefitCode.required': 'Benefit code is required',
    'benefitCode.maxLength': 'Benefit code should not exceed {{ options.maxLength }} characters',
  };
}
