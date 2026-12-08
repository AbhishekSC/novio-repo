import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { SpendVoucherCodeStatusEnum } from 'Contracts/enums/SpendVoucher';

export default class SpendVoucherCodeUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    spendVoucherMasterId: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
    voucherCode: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
    vendorName: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
    vendorExpiryDate: schema.date.optional(),
    status: schema.enum.optional(Object.values(SpendVoucherCodeStatusEnum)),
    assignedCustomerId: schema.number.optional(),
    assignedAt: schema.date.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'spendVoucherMasterId.maxLength': 'Spend voucher master id should not exceed {{ options.maxLength }} characters',
    'voucherCode.maxLength': 'Voucher code should not exceed {{ options.maxLength }} characters',
    'vendorName.maxLength': 'Vendor name should not exceed {{ options.maxLength }} characters',
    'status.enum': 'Enter a valid status',
  };
}
