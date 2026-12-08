import { BaseModel, column } from '@adonisjs/lucid/orm';
import { DateTime } from 'luxon';
import { VoucherCategoryEnum, VoucherPartnerEnum } from '#contracts/enums/vouchers';

// Faithful port of customer-api's VoucherMasterV2 — deliberately kept
// denormalized exactly as it is in the real system (4 repeated pricing-tier
// column blocks: NON_CARDED/2K/5K/10K), not split into a separate pricing
// table. Migration means moving the real schema as-is, not redesigning it.
export default class VoucherMasterV2 extends BaseModel {
  public static readonly table = 'tbl_voucher_master_v2';

  @column({ isPrimary: true })
  declare id: string;

  @column()
  declare header: string;

  @column()
  declare subHeader: string | null;

  @column()
  declare brandName: string;

  @column()
  declare denomination: number;

  @column()
  declare isActive: boolean;

  @column()
  declare partner: VoucherPartnerEnum;

  @column()
  declare productCode: string;

  @column()
  declare uatProductCode: string | null;

  @column()
  declare title: string;

  @column()
  declare productDescription: string;

  @column()
  declare savingNonCarded: number;

  @column()
  declare pricingNonCarded: string | null;

  @column()
  declare amountNonCarded: number;

  @column()
  declare coinsNonCarded: number | null;

  @column()
  declare isActiveNonCarded: boolean;

  // Explicit columnName overrides below: Lucid's default camelCase->snake_case
  // conversion turns e.g. "isActive2K" into "is_active_2_k" (extra underscore
  // before the digit), but the real column (see the migration) is
  // "is_active2_k" — without the override these always read as undefined,
  // silently making every carded pricing tier permanently unreachable.
  @column({ columnName: 'saving2_k' })
  declare saving2K: number;

  @column({ columnName: 'pricing2_k' })
  declare pricing2K: string | null;

  @column({ columnName: 'amount2_k' })
  declare amount2K: number;

  @column({ columnName: 'coins2_k' })
  declare coins2K: number;

  @column({ columnName: 'is_active2_k' })
  declare isActive2K: boolean;

  @column({ columnName: 'saving5_k' })
  declare saving5K: number;

  @column({ columnName: 'pricing5_k' })
  declare pricing5K: string | null;

  @column({ columnName: 'amount5_k' })
  declare amount5K: number;

  @column({ columnName: 'coins5_k' })
  declare coins5K: number;

  @column({ columnName: 'is_active5_k' })
  declare isActive5K: boolean;

  @column({ columnName: 'saving10_k' })
  declare saving10K: number;

  @column({ columnName: 'pricing10_k' })
  declare pricing10K: string | null;

  @column({ columnName: 'amount10_k' })
  declare amount10K: number;

  @column({ columnName: 'coins10_k' })
  declare coins10K: number;

  @column({ columnName: 'is_active10_k' })
  declare isActive10K: boolean;

  @column()
  declare logo: string;

  @column()
  declare termsAndConditions: { points: string[] };

  @column()
  declare steps: { points: string[] };

  @column()
  declare groupId: string;

  @column()
  declare redemptionLink: string;

  @column()
  declare taxAndCharges: number | null;

  @column()
  declare voucherBanner: string;

  @column()
  declare voucherCardBanner: string | null;

  @column()
  declare category: VoucherCategoryEnum;

  @column()
  declare order: number;

  @column()
  declare costToCredilio: number;

  @column()
  declare monthlyDenominationRedemptionLimit: number;

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime;

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  declare updatedAt: DateTime;
}
