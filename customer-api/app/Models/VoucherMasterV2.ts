import { column } from '@ioc:Adonis/Lucid/Orm';
import { VoucherCategoryEnum, VoucherPartnerEnum } from 'Contracts/enums/Vouchers';
import BaseStringIdModel from './BaseStringIdModel';

export default class VoucherMasterV2 extends BaseStringIdModel {
  public static table = 'tbl_voucher_master_v2';

  @column()
  public header: string;

  @column()
  public subHeader: string;

  @column()
  public brandName: string;

  @column()
  public denomination: number;

  @column()
  public isActive: boolean;

  @column()
  public partner: VoucherPartnerEnum;

  @column()
  public productCode: string;

  @column()
  public uatProductCode: string | null;

  @column()
  public title: string;

  @column()
  public productDescription: string;

  @column()
  public savingNonCarded: number;

  @column()
  public pricingNonCarded: string | null;

  @column()
  public amountNonCarded: number;

  @column()
  public coinsNonCarded: number | null;

  @column()
  public isActiveNonCarded: boolean;

  @column()
  public saving2K: number;

  @column()
  public pricing2K: string | null;

  @column()
  public amount2K: number;

  @column()
  public coins2K: number;

  @column()
  public isActive2K: boolean;

  @column()
  public saving5K: number;

  @column()
  public pricing5K: string | null;

  @column()
  public amount5K: number;

  @column()
  public coins5K: number;

  @column()
  public isActive5K: boolean;

  @column()
  public saving10K: number;

  @column()
  public pricing10K: string | null;

  @column()
  public amount10K: number;

  @column()
  public coins10K: number;

  @column()
  public isActive10K: boolean;

  @column()
  public logo: string;

  @column()
  public termsAndConditions: { points: string[] };

  @column()
  public steps: { points: string[] };

  @column()
  public groupId: string;

  @column()
  public redemptionLink: string;

  @column()
  public taxAndCharges: number | null;

  @column()
  public voucherBanner: string;

  @column()
  public voucherCardBanner: string | null;

  @column()
  public category: VoucherCategoryEnum;

  @column()
  public order: number;

  @column()
  public costToCredilio: number;

  @column()
  public monthlyDenominationRedemptionLimit: number;
}
