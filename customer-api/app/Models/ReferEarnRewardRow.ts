import { BelongsTo, belongsTo, column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import ReferEarnRewardQueueLog from './ReferEarnRewardQueueLog';

export default class ReferEarnRewardRow extends BaseNumberIdModel {
  public static table = 'tbl_refer_earn_reward_rows';

  @column()
  public referEarnRewardQueueId: number;

  @belongsTo(() => ReferEarnRewardQueueLog, {
    localKey: 'id',
    foreignKey: 'referEarnRewardQueueId',
  })
  public log: BelongsTo<typeof ReferEarnRewardQueueLog>;

  @column()
  public referralTransactionId: number;

  @column()
  public vpaId: string;

  @column()
  public novioId: string;

  @column()
  public mobileNumber: string;

  @column()
  public name: string;

  @column()
  public type: string;

  @column()
  public refereeNovioId: string;

  @column()
  public cardIssuedDate: string;

  @column()
  public lender: string;

  @column()
  public fdAmount: string;

  @column()
  public campaignName: string;

  @column()
  public paymentAmount: string;

  @column()
  public paymentStatus: string;

  @column()
  public paymentDate: string;

  @column()
  public success: boolean;

  @column()
  public error: boolean;

  @column()
  public response: string;

  @column()
  public utr: string;

  @column()
  public remarks: string;

  @column()
  public comment: string;

  @column()
  public credilioLeadId: string;
}
