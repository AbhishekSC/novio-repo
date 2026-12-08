import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { SpendVoucherTypeEnum, SpendVoucherRedemptionTypeEnum } from 'Contracts/enums/SpendVoucher';

export default class SpendVoucherMasterUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    voucherTitle: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
    voucherType: schema.enum.optional(Object.values(SpendVoucherTypeEnum)),
    voucherBenefit: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
    allowedBenefitCodes: schema.array.optional().members(schema.string({ trim: true })),
    description: schema.string.optional({ trim: true }),
    logo: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
    redemptionType: schema.enum.optional(Object.values(SpendVoucherRedemptionTypeEnum)),
    maxRedemptionLimit: schema.number.optional(),
    voucherValidityDays: schema.number.optional(),
    inventoryAlertThreshold: schema.number.optional(),
    lastInventoryAlertAt: schema.date.optional(),
    steps: schema.object.optional().members({
      points: schema.array.optional().members(schema.string({ trim: true })),
    }),
    termsAndConditions: schema.object.optional().members({
      points: schema.array.optional().members(schema.string({ trim: true })),
    }),
    isActive: schema.boolean.optional(),
    minFdAmount: schema.number.optional(),
    minimumMonthlySpendAmount: schema.number.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'voucherTitle.maxLength': 'Voucher title should not exceed {{ options.maxLength }} characters',
    'voucherBenefit.maxLength': 'Voucher benefit should not exceed {{ options.maxLength }} characters',
    'logo.maxLength': 'Logo should not exceed {{ options.maxLength }} characters',
    'voucherType.enum': 'Enter a valid voucher type',
    'redemptionType.enum': 'Enter a valid redemption type',
  };
}
