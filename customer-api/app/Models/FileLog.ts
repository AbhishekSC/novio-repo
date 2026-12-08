import { DateTime } from 'luxon';
import { column, hasMany, HasMany, belongsTo, BelongsTo } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { DcbFileTypeEnum, DcbFileStatusEnum } from 'Contracts/enums/DcbRewards';
import DcbEarnedRewardsRow from './DcbEarnedRewardsRow';
import DcbBurnRewardsRow from './DcbBurnRewardsRow';
import Document from './Document';

export default class FileLog extends BaseNumberIdModel {
  public static table = 'tbl_file_logs';

  @column()
  public fileName: string;

  @column()
  public fileType: DcbFileTypeEnum;

  @column()
  public source: string;

  @column()
  public filePath: string;

  @column.dateTime()
  public sftpDownloadedAt: DateTime;

  @column()
  public totalRecords: number;

  @column()
  public processedRecords: number;

  @column()
  public failedRecords: number;

  @column()
  public status: DcbFileStatusEnum;

  @column.date()
  public reportingDate: DateTime;

  @column()
  public documentId: number;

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

  @belongsTo(() => Document, { foreignKey: 'documentId' })
  public document: BelongsTo<typeof Document>;

  @hasMany(() => DcbEarnedRewardsRow, { foreignKey: 'fileLogId' })
  public earnedRewardsRows: HasMany<typeof DcbEarnedRewardsRow>;

  @hasMany(() => DcbBurnRewardsRow, { foreignKey: 'fileLogId' })
  public burnRewardsRows: HasMany<typeof DcbBurnRewardsRow>;
}
