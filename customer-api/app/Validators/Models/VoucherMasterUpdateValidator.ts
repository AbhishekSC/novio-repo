import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { VoucherCategoryEnum, VoucherPartnerEnum } from 'Contracts/enums/Vouchers';

const MAX_VOUCHER_SAVINGS_PERCENT = 25;

export default class VoucherMasterUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    header: schema.string.optional({ trim: true }),
    subHeader: schema.string.optional({ trim: true }),
    brandName: schema.string.optional({ trim: true }),
    denomination: schema.number.optional(),
    isActive: schema.boolean.optional(),
    partner: schema.enum.optional(Object.values(VoucherPartnerEnum)),
    productCode: schema.string.optional({ trim: true }),
    uatProductCode: schema.string.optional({ trim: true }),
    title: schema.string.optional({ trim: true }),
    productDescription: schema.string.optional({ trim: true }),
    coins: schema.number.optional(),
    amount: schema.number.optional(),
    savings: schema.number.optional([rules.range(0, MAX_VOUCHER_SAVINGS_PERCENT)]),
    logo: schema.string.optional({ trim: true }),
    termsAndConditions: schema.object.optional().members({
      points: schema.array.optional().members(schema.string.optional({ trim: true }, [rules.maxLength(2000)])),
    }),
    steps: schema.object.optional().members({
      points: schema.array.optional().members(schema.string.optional({ trim: true }, [rules.maxLength(2000)])),
    }),
    groupId: schema.string.optional({ trim: true }),
    redemptionLink: schema.string.optional({ trim: true }),
    taxAndCharges: schema.number.optional(),
    order: schema.number.optional(),
    voucherBanner: schema.string.optional({ trim: true }),
    voucherCardBanner: schema.string.optional({ trim: true }),
    category: schema.enum.optional(Object.values(VoucherCategoryEnum)),
    monthlyDenominationRedemptionLimit: schema.number.optional(),
    costToCredilio: schema.number.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'partner.enum': 'Enter a valid partner',
    'category.enum': 'Enter a valid Category',
    'savings.range': 'Savings must be between {{ options.start }} and {{ options.stop }}',
  };
}
