import { DateTime } from 'luxon';
import { column, belongsTo, BelongsTo } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import DcbEarnedRewardsQueueLog from './DcbEarnedRewardsQueueLog';
import FileLog from './FileLog';

export default class DcbEarnedRewardsRow extends BaseNumberIdModel {
  public static table = 'tbl_dcb_earned_rewards_rows';

  @column()
  public dcbEarnedRewardsQueueLogId: number;

  @column()
  public fileLogId: number;

  @column()
  public rowNumber: number;

  @column()
  public transactionId: string;

  @column()
  public entityId: string;

  @column()
  public fromDateTime: string;

  @column()
  public toDateTime: string;

  @column()
  public pointsEarned: string;

  @column()
  public reportingDate: string;

  @column()
  public isValid: boolean;

  @column({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    prepare: (value: any) => (value ? JSON.stringify(value) : null),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    consume: (value: any) => value,
  })
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public validationErrors: Record<string, any>;

  @column()
  public processingStatus: string;

  @column()
  public processingError: string;

  @column.dateTime()
  public processedAt: DateTime;

  @belongsTo(() => DcbEarnedRewardsQueueLog, { foreignKey: 'dcbEarnedRewardsQueueLogId' })
  public queueLog: BelongsTo<typeof DcbEarnedRewardsQueueLog>;

  @belongsTo(() => FileLog, { foreignKey: 'fileLogId' })
  public fileLog: BelongsTo<typeof FileLog>;
}
