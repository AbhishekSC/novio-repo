import { rules, schema } from '@ioc:Adonis/Core/Validator';
import VoucherMaster from 'App/Models/VoucherMaster';
import Utils from 'App/Utils/Utils';
import { VoucherCategoryEnum, VoucherPartnerEnum } from 'Contracts/enums/Vouchers';

const MAX_VOUCHER_SAVINGS_PERCENT = 25;

export default class VoucherMasterCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.string({ trim: true }, [rules.unique({ table: VoucherMaster.table, column: 'id' })]),
    header: schema.string({ trim: true }),
    subHeader: schema.string({ trim: true }),
    brandName: schema.string({ trim: true }),
    denomination: schema.number(),
    isActive: schema.boolean(),
    partner: schema.enum(Object.values(VoucherPartnerEnum)),
    productCode: schema.string({ trim: true }),
    uatProductCode: schema.string.optional({ trim: true }),
    title: schema.string({ trim: true }),
    productDescription: schema.string({ trim: true }),
    coins: schema.number(),
    amount: schema.number(),
    savings: schema.number([rules.range(0, MAX_VOUCHER_SAVINGS_PERCENT)]),
    logo: schema.string({ trim: true }),
    termsAndConditions: schema.object().members({
      points: schema.array.optional().members(schema.string.optional({ trim: true }, [rules.maxLength(2000)])),
    }),
    steps: schema.object().members({
      points: schema.array.optional().members(schema.string.optional({ trim: true }, [rules.maxLength(2000)])),
    }),
    groupId: schema.string({ trim: true }),
    redemptionLink: schema.string({ trim: true }),
    taxAndCharges: schema.number.optional(),
    voucherBanner: schema.string({ trim: true }),
    voucherCardBanner: schema.string({ trim: true }),
    order: schema.number(),
    category: schema.enum(Object.values(VoucherCategoryEnum)),
    monthlyDenominationRedemptionLimit: schema.number(),
    costToCredilio: schema.number(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'id.required': 'Id is required',
    'id.unique': 'Id already in use',
    'header.required': 'Header is required',
    'subHeader.required': 'Sub header is required',
    'brandName.required': 'Brand name is required',
    'denomination.required': 'Denomination is required',
    'isActive.required': 'Please specify the voucher is active or not',
    'partner.required': 'Partner is required',
    'partner.enum': 'Enter a valid partner',
    'productCode.required': 'Product code is required',
    'title.required': 'Title is required',
    'productDescription.required': 'Product Description is required',
    'coins.required': 'Coins are required',
    'amount.required': 'Amount is required',
    'savings.required': 'Savings is required',
    'savings.range': 'Savings must be between {{ options.start }} and {{ options.stop }}',
    'logo.required': 'Logo is required',
    'termsAndConditions.required': 'Terms And Conditions are required',
    'steps.required': 'Steps are required',
    'groupId.required': 'Group id is required',
    'redemptionLink.required': 'Redemption link is required ',
    'category.required': 'Category is required',
    'category.enum': 'Enter a valid Category',
    'order.required': 'Order is required',
    'costToCredilio.required': 'Cost to credilio is required',
  };
}
