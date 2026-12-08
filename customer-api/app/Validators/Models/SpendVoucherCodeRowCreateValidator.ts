import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class SpendVoucherCodeRowCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public refs = schema.refs(this.data);

  public schema = schema.create({
    logId: schema.number(),
    voucherId: schema.string({ trim: true }, [rules.maxLength(100)]),
    voucherCode: schema.string({ trim: true }, [rules.maxLength(100)]),
    vendorName: schema.string({ trim: true }, [rules.maxLength(100)]),
    expiryDate: schema.string({ trim: true }),
    success: schema.boolean.optional(),
    error: schema.boolean.optional(),
    errorDetails: schema.string.optional({ trim: true }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'logId.required': 'Log id is required',
    'voucherId.required': 'Voucher id is required',
    'voucherId.maxLength': 'Voucher id should not exceed {{ options.maxLength }} characters',
    'voucherCode.required': 'Voucher code is required',
    'voucherCode.maxLength': 'Voucher code should not exceed {{ options.maxLength }} characters',
    'vendorName.required': 'Vendor name is required',
    'vendorName.maxLength': 'Vendor name should not exceed {{ options.maxLength }} characters',
    'expiryDate.required': 'Expiry date is required',
  };
}
