import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';

export type ReferralHistoryMetaType = Record<string, unknown>;

export default class ReferralHistory extends BaseNumberIdModel {
  public static table = 'tbl_referral_history';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public referrerId: number;

  @column()
  public refereeId: number;

  @column()
  public isRegistered: boolean;

  @column()
  public isJourneyStarted: boolean;

  @column()
  public lenderId: string | null;

  @column()
  public isCardIssued: boolean;

  @column()
  public referrerCode: string;

  @column()
  public meta: ReferralHistoryMetaType | null;
}
