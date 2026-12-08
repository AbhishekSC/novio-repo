import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { SpendVoucherCodeStatusEnum } from 'Contracts/enums/SpendVoucher';

export default class SpendVoucherCodeCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    spendVoucherMasterId: schema.string({ trim: true }, [rules.maxLength(100)]),
    voucherCode: schema.string({ trim: true }, [rules.maxLength(100)]),
    vendorName: schema.string({ trim: true }, [rules.maxLength(100)]),
    vendorExpiryDate: schema.date(),
    status: schema.enum(Object.values(SpendVoucherCodeStatusEnum)),
    assignedCustomerId: schema.number.optional(),
    assignedAt: schema.date.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'spendVoucherMasterId.required': 'Spend voucher master id is required',
    'spendVoucherMasterId.maxLength': 'Spend voucher master id should not exceed {{ options.maxLength }} characters',
    'voucherCode.required': 'Voucher code is required',
    'voucherCode.maxLength': 'Voucher code should not exceed {{ options.maxLength }} characters',
    'vendorName.required': 'Vendor name is required',
    'vendorName.maxLength': 'Vendor name should not exceed {{ options.maxLength }} characters',
    'vendorExpiryDate.required': 'Vendor expiry date is required',
    'status.required': 'Status is required',
    'status.enum': 'Enter a valid status',
  };
}
