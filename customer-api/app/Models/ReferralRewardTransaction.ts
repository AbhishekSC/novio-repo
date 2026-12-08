import { column } from '@ioc:Adonis/Lucid/Orm';
import { DateTime } from 'luxon';
import BaseNumberIdModel from './BaseNumberIdModel';
import {
  JourneyStatusEnum,
  ReferEarnRecipientType,
  ReferEarnTransactionStatusEnum,
} from 'Contracts/enums/ReferEarnEnum';
import { NovioLenderEnum } from 'Contracts/enums/Customer';

export default class ReferralRewardTransaction extends BaseNumberIdModel {
  public static table = 'tbl_referral_reward_transactions';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public campaignId: string | null;

  @column()
  public referrerId: number;

  @column()
  public refereeId: number;

  @column()
  public recipientType: ReferEarnRecipientType;

  @column()
  public amount: number;

  @column()
  public amountProcessed: boolean;

  @column()
  public novioCoin: number;

  @column()
  public novioCoinProcessed: boolean;

  @column()
  public status: ReferEarnTransactionStatusEnum;

  @column()
  public journeyStatus: JourneyStatusEnum;

  @column()
  public error: boolean;

  @column()
  public isRefereeThresHoldMet: boolean;

  @column()
  public remark: string | null;

  @column.dateTime()
  public processedAt: DateTime | null;

  @column()
  public referralNumber: number;

  @column()
  public eventProcessed: boolean;

  @column()
  public referralHistoryId: number | null;

  @column()
  public lenderId: NovioLenderEnum;

  @column()
  public lenderLeadId: number | null;

  @column()
  public utr: string;

  @column()
  public isPayoutSent: boolean;

  @column.dateTime()
  public payoutSentAt: DateTime | null;

  @column()
  public disbursedDate: DateTime | string;
}
