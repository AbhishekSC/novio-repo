import { belongsTo, BelongsTo, column, hasMany, HasMany } from '@ioc:Adonis/Lucid/Orm';
import { DateTime } from 'luxon';
import BaseNumberIdModel from './BaseNumberIdModel';
import Document from './Document';
import FileLog from './FileLog';
import DcbEarnedRewardsRow from './DcbEarnedRewardsRow';
import { DcbFileStatusEnum } from 'Contracts/enums/DcbRewards';

export default class DcbEarnedRewardsQueueLog extends BaseNumberIdModel {
  public static table = 'tbl_dcb_earned_rewards_queue_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public documentId: number;

  @belongsTo(() => Document, { foreignKey: 'documentId' })
  public document: BelongsTo<typeof Document>;

  @column()
  public fileLogId: number;

  @belongsTo(() => FileLog, { foreignKey: 'fileLogId' })
  public fileLog: BelongsTo<typeof FileLog>;

  @column.date()
  public reportingDate: DateTime;

  @column()
  public fileName: string;

  @column()
  public status: DcbFileStatusEnum;

  @column()
  public totalRecords: number;

  @column()
  public processedRecords: number;

  @column()
  public failedRecords: number;

  @column()
  public processed: boolean;

  @column.dateTime()
  public processedAt: DateTime;

  @column()
  public error: boolean;

  @column.dateTime()
  public errorAt: DateTime;

  @column({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    prepare: (value: any) => (value ? JSON.stringify(value) : null),
    consume: (value: string) => (value ? JSON.parse(value) : null),
  })
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public errorDetails: Record<string, any>;

  @hasMany(() => DcbEarnedRewardsRow, { foreignKey: 'dcbEarnedRewardsQueueLogId' })
  public rows: HasMany<typeof DcbEarnedRewardsRow>;
}
