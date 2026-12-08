import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseStringIdModel from './BaseStringIdModel';
import { SpendVoucherTypeEnum, SpendVoucherRedemptionTypeEnum } from 'Contracts/enums/SpendVoucher';
import { DateTime } from 'luxon';

export default class SpendVoucherMaster extends BaseStringIdModel {
  public static table = 'tbl_spend_voucher_masters';

  public get disableIdGeneration(): boolean {
    return true;
  }

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public id: string;

  @column()
  public voucherTitle: string;

  @column()
  public voucherType: SpendVoucherTypeEnum;

  @column()
  public voucherBenefit: string;

  @column({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    prepare: (value: any) => (value ? JSON.stringify(value) : null),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    consume: (value: any) => (value ? (typeof value === 'string' ? JSON.parse(value) : value) : null),
  })
  public allowedBenefitCodes: string[];

  @column()
  public description: string;

  @column()
  public logo: string;

  @column()
  public redemptionType: SpendVoucherRedemptionTypeEnum;

  @column()
  public maxRedemptionLimit: number;

  @column()
  public voucherValidityDays: number;

  @column()
  public inventoryAlertThreshold: number;

  @column()
  public termsAndConditions: { points: string[] };

  @column()
  public steps: { points: string[] };

  @column()
  public isActive: boolean;

  @column.dateTime()
  public lastInventoryAlertAt: DateTime | null;

  @column()
  public minFdAmount: number;

  @column()
  public minimumMonthlySpendAmount: number;
}
