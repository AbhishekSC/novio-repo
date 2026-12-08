import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { CustomerSpendVoucherStatusEnum, SpendVoucherTypeEnum } from 'Contracts/enums/SpendVoucher';

export default class CustomerSpendVoucherCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number(),
    spendVoucherMasterId: schema.string({ trim: true }, [rules.maxLength(100)]),
    benefitCode: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
    spendVoucherCodeId: schema.number.optional([rules.unsigned()]),
    isQualified: schema.boolean(),
    startDate: schema.date(),
    endDate: schema.date(),
    qualifiedAt: schema.date.optional(),
    expiryDate: schema.date.optional(),
    claimedAt: schema.date.optional(),
    status: schema.enum(Object.values(CustomerSpendVoucherStatusEnum)),
    voucherType: schema.enum(Object.values(SpendVoucherTypeEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.required': 'Customer id is required',
    'spendVoucherMasterId.required': 'Spend voucher master id is required',
    'benefitCode.required': 'Benefit code is required',
    'spendVoucherCodeId.required': 'Spend voucher code id is required',
    'spendVoucherMasterId.maxLength': 'Spend voucher master id should not exceed {{ options.maxLength }} characters',
    'benefitCode.maxLength': 'Benefit code should not exceed {{ options.maxLength }} characters',
    'isQualified.required': 'Please specify if the customer is qualified or not',
    'startDate.required': 'Start date is required',
    'endDate.required': 'End date is required',
    'qualifiedAt.required': 'Qualified at is required',
    'expiryDate.required': 'Expiry date is required',
    'status.required': 'Status is required',
    'status.enum': 'Enter a valid status',
    'voucherType.required': 'Voucher type is required',
    'voucherType.enum': 'Enter a valid voucher type',
  };
}
