import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { CustomerSpendVoucherStatusEnum, SpendVoucherTypeEnum } from 'Contracts/enums/SpendVoucher';

export default class CustomerSpendVoucherUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number.optional(),
    spendVoucherMasterId: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
    benefitCode: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
    spendVoucherCodeId: schema.number.optional([rules.unsigned()]),
    isQualified: schema.boolean.optional(),
    startDate: schema.date.optional(),
    endDate: schema.date.optional(),
    qualifiedAt: schema.date.optional(),
    expiryDate: schema.date.optional(),
    claimedAt: schema.date.optional(),
    status: schema.enum.optional(Object.values(CustomerSpendVoucherStatusEnum)),
    voucherType: schema.enum.optional(Object.values(SpendVoucherTypeEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'spendVoucherMasterId.maxLength': 'Spend voucher master id should not exceed {{ options.maxLength }} characters',
    'benefitCode.maxLength': 'Benefit code should not exceed {{ options.maxLength }} characters',
    'spendVoucherCodeId.unsigned': 'Spend voucher code id must be positive',
    'status.enum': 'Enter a valid status',
    'voucherType.enum': 'Enter a valid voucher type',
  };
}
