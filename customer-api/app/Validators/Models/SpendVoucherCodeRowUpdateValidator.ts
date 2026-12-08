import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class SpendVoucherCodeRowUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public refs = schema.refs(this.data);

  public schema = schema.create({
    voucherId: schema.string.optional({ trim: true }),
    voucherCode: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
    vendorName: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
    expiryDate: schema.string.optional({ trim: true }),
    success: schema.boolean.optional(),
    error: schema.boolean.optional(),
    errorDetails: schema.string.optional({ trim: true }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'voucherCode.maxLength': 'Voucher code should not exceed {{ options.maxLength }} characters',
    'vendorName.maxLength': 'Vendor name should not exceed {{ options.maxLength }} characters',
  };
}
