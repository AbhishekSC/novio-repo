import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class CustomerSpendVoucherRowValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerCode: schema.string({ trim: true }, [rules.maxLength(20)]),
    isQualified: schema.string({ trim: true }, [rules.maxLength(5)]),
    voucherId: schema.string({ trim: true }, [rules.maxLength(100)]),
    benefitCode: schema.string({ trim: true }, [rules.maxLength(100)]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'voucherId.required': 'Voucher id is required',
    'voucherId.maxLength': 'Voucher id should not exceed {{ options.maxLength }} characters',
    'benefitCode.required': 'Benefit code is required',
    'benefitCode.maxLength': 'Benefit code should not exceed {{ options.maxLength }} characters',
    'customerCode.required': 'Customer code is required',
    'customerCode.maxLength': 'Customer code should not exceed {{ options.maxLength }} characters',
    'isQualified.required': 'Is qualified is required',
    'isQualified.maxLength': 'Is qualified should not exceed {{ options.maxLength }} characters',
  };
}
