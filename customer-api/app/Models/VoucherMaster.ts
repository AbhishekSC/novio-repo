import { column } from '@ioc:Adonis/Lucid/Orm';
import { VoucherCategoryEnum, VoucherPartnerEnum } from 'Contracts/enums/Vouchers';
import BaseStringIdModel from './BaseStringIdModel';

export default class VoucherMaster extends BaseStringIdModel {
  public static table = 'tbl_voucher_masters';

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
  public uatProductCode: string;

  @column()
  public title: string;

  @column()
  public productDescription: string;

  @column()
  public coins: number;

  @column()
  public amount: number;

  @column()
  public savings: number;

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
  public taxAndCharges: number;

  @column()
  public voucherBanner: string;

  @column()
  public voucherCardBanner: string;

  @column()
  public category: VoucherCategoryEnum;

  @column()
  public order: number;

  @column()
  public costToCredilio: number;

  @column()
  public monthlyDenominationRedemptionLimit: number;
}
