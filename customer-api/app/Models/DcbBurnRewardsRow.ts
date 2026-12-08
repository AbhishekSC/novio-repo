import { DateTime } from 'luxon';
import { column, belongsTo, BelongsTo } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import Customer from './Customer';
import RewardsTransaction from './RewardsTransaction';
import CustomerReward from './CustomerReward';
import FileLog from './FileLog';

export default class DcbBurnRewardsRow extends BaseNumberIdModel {
  public static table = 'tbl_dcb_burn_rewards_rows';

  @column()
  public entityId: string;

  @column()
  public customerId: number;

  @column()
  public rewardBurn: number;

  @column.date()
  public burnDate: DateTime;

  @column()
  public rewardTransactionId: number;

  @column()
  public customerRewardId: number;

  @column()
  public bookingTransactionId: number;

  @column()
  public fileLogId: number;

  @column()
  public includedInFile: boolean;

  @column.dateTime()
  public includedAt: DateTime;

  @column()
  public uploadedToSftp: boolean;

  @column.dateTime()
  public uploadedAt: DateTime;

  @belongsTo(() => Customer, { foreignKey: 'customerId' })
  public customer: BelongsTo<typeof Customer>;

  @belongsTo(() => RewardsTransaction, { foreignKey: 'rewardTransactionId' })
  public rewardTransaction: BelongsTo<typeof RewardsTransaction>;

  @belongsTo(() => CustomerReward, { foreignKey: 'customerRewardId' })
  public customerReward: BelongsTo<typeof CustomerReward>;

  @belongsTo(() => FileLog, { foreignKey: 'fileLogId' })
  public fileLog: BelongsTo<typeof FileLog>;
}
