import { schema, rules } from '@ioc:Adonis/Core/Validator';
import SpendVoucherMaster from 'App/Models/SpendVoucherMaster';
import Utils from 'App/Utils/Utils';
import { SpendVoucherTypeEnum, SpendVoucherRedemptionTypeEnum } from 'Contracts/enums/SpendVoucher';

export default class SpendVoucherMasterCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.string({ trim: true }, [rules.unique({ table: SpendVoucherMaster.table, column: 'id' })]),
    voucherTitle: schema.string({ trim: true }, [rules.maxLength(100)]),
    voucherType: schema.enum(Object.values(SpendVoucherTypeEnum)),
    voucherBenefit: schema.string({ trim: true }, [rules.maxLength(100)]),
    allowedBenefitCodes: schema.array.optional().members(schema.string({ trim: true })),
    description: schema.string({ trim: true }),
    logo: schema.string({ trim: true }, [rules.maxLength(100)]),
    redemptionType: schema.enum(Object.values(SpendVoucherRedemptionTypeEnum)),
    maxRedemptionLimit: schema.number(),
    voucherValidityDays: schema.number(),
    inventoryAlertThreshold: schema.number.optional(),
    steps: schema.object().members({
      points: schema.array.optional().members(schema.string({ trim: true })),
    }),
    termsAndConditions: schema.object().members({
      points: schema.array.optional().members(schema.string({ trim: true })),
    }),
    isActive: schema.boolean(),
    minFdAmount: schema.number(),
    minimumMonthlySpendAmount: schema.number(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'id.required': 'Id is required',
    'id.unique': 'Id already in use',
    'voucherTitle.required': 'Voucher title is required',
    'voucherTitle.maxLength': 'Voucher title should not exceed {{ options.maxLength }} characters',
    'voucherType.required': 'Voucher type is required',
    'voucherType.enum': 'Enter a valid voucher type',
    'voucherBenefit.required': 'Voucher benefit is required',
    'voucherBenefit.maxLength': 'Voucher benefit should not exceed {{ options.maxLength }} characters',
    'description.required': 'Description is required',
    'logo.required': 'Logo is required',
    'logo.maxLength': 'Logo should not exceed {{ options.maxLength }} characters',
    'redemptionType.required': 'Redemption type is required',
    'redemptionType.enum': 'Enter a valid redemption type',
    'maxRedemptionLimit.required': 'Max redemption limit is required',
    'voucherValidityDays.required': 'Voucher validity days is required',
    'steps.required': 'Steps are required',
    'termsAndConditions.required': 'Terms and conditions are required',
    'isActive.required': 'Please specify if the voucher is active or not',
    'minFdAmount.required': 'Minimum FD amount is required',
    'minimumMonthlySpendAmount.required': 'Minimum monthly spend amount is required',
  };
}
