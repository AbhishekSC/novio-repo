import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class SpendVoucherCodeRowValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    voucherId: schema.string({ trim: true }, [rules.exists({ table: 'tbl_spend_voucher_masters', column: 'id' })]),
    voucherCode: schema.string({ trim: true }, [
      rules.maxLength(100),
      rules.unique({ table: 'tbl_spend_voucher_codes', column: 'voucher_code' }),
    ]),
    vendorName: schema.string({ trim: true }, [rules.maxLength(100)]),
    expiryDate: schema.string({ trim: true }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'voucherId.required': 'Voucher id is required',
    'voucherId.exists': 'Please enter a valid voucher id',
    'voucherCode.required': 'Voucher code is required',
    'voucherCode.maxLength': 'Voucher code should not exceed {{ options.maxLength }} characters',
    'voucherCode.unique': 'Voucher code already exists',
    'vendorName.required': 'Vendor name is required',
    'vendorName.maxLength': 'Vendor name should not exceed {{ options.maxLength }} characters',
    'expiryDate.required': 'Expiry date is required',
    'expiryDate.date': 'Expiry date is not a valid date',
  };
}
