import { BaseModel, column } from '@adonisjs/lucid/orm';
import { DateTime } from 'luxon';
import { VoucherCategoryEnum, VoucherPartnerEnum } from '#contracts/enums/vouchers';

// Faithful port of customer-api's VoucherMaster ("V1") — still live in
// production (app-version-gated), not actually frozen/legacy.
export default class VoucherMaster extends BaseModel {
  public static readonly table = 'tbl_voucher_masters';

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
  declare coins: number;

  @column()
  declare amount: number;

  @column()
  declare savings: number;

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
