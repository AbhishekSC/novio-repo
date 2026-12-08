import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { VoucherCategoryEnum, VoucherPartnerEnum } from 'Contracts/enums/Vouchers';

const MAX_VOUCHER_SAVINGS_PERCENT = 25;

export default class VoucherMasterV2UpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    header: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
    subHeader: schema.string.nullableAndOptional({ trim: true }, [rules.maxLength(100)]),
    brandName: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
    denomination: schema.number.optional([rules.range(1, 50000)]),
    isActive: schema.boolean.optional(),
    partner: schema.enum.optional(Object.values(VoucherPartnerEnum)),
    productCode: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
    uatProductCode: schema.string.nullableAndOptional({ trim: true }, [rules.maxLength(100)]),
    title: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
    productDescription: schema.string.optional({ trim: true }),
    savingNonCarded: schema.number.optional([rules.range(0, MAX_VOUCHER_SAVINGS_PERCENT)]),
    pricingNonCarded: schema.string.nullableAndOptional({ trim: true }, [rules.maxLength(50)]),
    amountNonCarded: schema.number.optional([rules.range(1, 50000)]),
    coinsNonCarded: schema.number.nullableAndOptional([rules.range(0, 50000)]),
    isActiveNonCarded: schema.boolean.optional(),
    saving2K: schema.number.optional([rules.range(0, MAX_VOUCHER_SAVINGS_PERCENT)]),
    pricing2K: schema.string.nullableAndOptional({ trim: true }, [rules.maxLength(50)]),
    amount2K: schema.number.optional([rules.range(1, 50000)]),
    coins2K: schema.number.optional([rules.range(0, 50000)]),
    isActive2K: schema.boolean.optional(),
    saving5K: schema.number.optional([rules.range(0, MAX_VOUCHER_SAVINGS_PERCENT)]),
    pricing5K: schema.string.nullableAndOptional({ trim: true }, [rules.maxLength(50)]),
    amount5K: schema.number.optional([rules.range(1, 50000)]),
    coins5K: schema.number.optional([rules.range(0, 50000)]),
    isActive5K: schema.boolean.optional(),
    saving10K: schema.number.optional([rules.range(0, MAX_VOUCHER_SAVINGS_PERCENT)]),
    pricing10K: schema.string.nullableAndOptional({ trim: true }, [rules.maxLength(50)]),
    amount10K: schema.number.optional([rules.range(1, 50000)]),
    coins10K: schema.number.optional([rules.range(0, 50000)]),
    isActive10K: schema.boolean.optional(),
    logo: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
    termsAndConditions: schema.object.optional().members({
      points: schema.array.optional().members(schema.string.optional({ trim: true }, [rules.maxLength(2000)])),
    }),
    steps: schema.object.optional().members({
      points: schema.array.optional().members(schema.string.optional({ trim: true }, [rules.maxLength(2000)])),
    }),
    groupId: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
    redemptionLink: schema.string.optional({ trim: true }, [rules.maxLength(500)]),
    taxAndCharges: schema.number.nullableAndOptional([rules.range(0, 50000)]),
    voucherBanner: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
    voucherCardBanner: schema.string.nullableAndOptional({ trim: true }, [rules.maxLength(100)]),
    order: schema.number.optional([rules.range(0, 100000)]),
    category: schema.enum.optional(Object.values(VoucherCategoryEnum)),
    monthlyDenominationRedemptionLimit: schema.number.optional([rules.range(0, 100000)]),
    costToCredilio: schema.number.optional([rules.range(1, 50000)]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'header.maxLength': 'Header cannot exceed {{ options.maxLength }} characters',
    'subHeader.maxLength': 'Sub header cannot exceed {{ options.maxLength }} characters',
    'brandName.maxLength': 'Brand name cannot exceed {{ options.maxLength }} characters',
    'denomination.range': 'Denomination must be between {{ options.start }} and {{ options.stop }}',
    'partner.enum': 'Enter a valid partner',
    'productCode.maxLength': 'Product code cannot exceed {{ options.maxLength }} characters',
    'uatProductCode.maxLength': 'UAT product code cannot exceed {{ options.maxLength }} characters',
    'title.maxLength': 'Title cannot exceed {{ options.maxLength }} characters',
    'savingNonCarded.range': 'Non-carded saving must be between {{ options.start }} and {{ options.stop }}',
    'pricingNonCarded.maxLength': 'Non-carded pricing cannot exceed {{ options.maxLength }} characters',
    'amountNonCarded.range': 'Non-carded amount must be between {{ options.start }} and {{ options.stop }}',
    'coinsNonCarded.range': 'Non-carded coins must be between {{ options.start }} and {{ options.stop }}',
    'saving2K.range': '2K saving must be between {{ options.start }} and {{ options.stop }}',
    'pricing2K.maxLength': '2K pricing cannot exceed {{ options.maxLength }} characters',
    'amount2K.range': '2K amount must be between {{ options.start }} and {{ options.stop }}',
    'coins2K.range': '2K coins must be between {{ options.start }} and {{ options.stop }}',
    'saving5K.range': '5K saving must be between {{ options.start }} and {{ options.stop }}',
    'pricing5K.maxLength': '5K pricing cannot exceed {{ options.maxLength }} characters',
    'amount5K.range': '5K amount must be between {{ options.start }} and {{ options.stop }}',
    'coins5K.range': '5K coins must be between {{ options.start }} and {{ options.stop }}',
    'saving10K.range': '10K saving must be between {{ options.start }} and {{ options.stop }}',
    'pricing10K.maxLength': '10K pricing cannot exceed {{ options.maxLength }} characters',
    'amount10K.range': '10K amount must be between {{ options.start }} and {{ options.stop }}',
    'coins10K.range': '10K coins must be between {{ options.start }} and {{ options.stop }}',
    'logo.maxLength': 'Logo cannot exceed {{ options.maxLength }} characters',
    'groupId.maxLength': 'Group id cannot exceed {{ options.maxLength }} characters',
    'redemptionLink.maxLength': 'Redemption link cannot exceed {{ options.maxLength }} characters',
    'taxAndCharges.range': 'Tax and charges must be between {{ options.start }} and {{ options.stop }}',
    'voucherBanner.maxLength': 'Voucher banner cannot exceed {{ options.maxLength }} characters',
    'voucherCardBanner.maxLength': 'Voucher card banner cannot exceed {{ options.maxLength }} characters',
    'order.range': 'Order must be between {{ options.start }} and {{ options.stop }}',
    'category.enum': 'Enter a valid Category',
    'monthlyDenominationRedemptionLimit.range':
      'Monthly denomination redemption limit must be between {{ options.start }} and {{ options.stop }}',
    'costToCredilio.range': 'Cost to credilio must be between {{ options.start }} and {{ options.stop }}',
  };
}
