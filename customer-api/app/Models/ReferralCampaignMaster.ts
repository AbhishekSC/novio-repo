import { column } from '@ioc:Adonis/Lucid/Orm';
import { DateTime } from 'luxon';
import BaseStringIdModel from './BaseStringIdModel';

export default class ReferralCampaignMaster extends BaseStringIdModel {
  public static table = 'tbl_referral_campaign_master';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public campaignName: string;

  @column()
  public referral1Cash: number;

  @column()
  public referral2Cash: number;

  @column()
  public referral3Cash: number;

  @column()
  public referral4Cash: number;

  @column()
  public referral5Cash: number;

  @column()
  public referral6OnwardsCash: number;

  @column()
  public referral1Coins: number;

  @column()
  public referral2Coins: number;

  @column()
  public referral3Coins: number;

  @column()
  public referral4Coins: number;

  @column()
  public referral5Coins: number;

  @column()
  public referral6OnwardsCoins: number;

  @column()
  public referralCashLessThanMin: number;

  @column()
  public referralCoinsLessThanMin: number;

  @column()
  public referrerHeaderBanner: string;

  @column()
  public refereeHeaderBanner: string;

  @column()
  public refereeCash: number;

  @column()
  public refereeCoins: number;

  @column.date()
  public startDate: DateTime;

  @column.date()
  public endDate: DateTime;

  @column()
  public isActive: boolean;
}
