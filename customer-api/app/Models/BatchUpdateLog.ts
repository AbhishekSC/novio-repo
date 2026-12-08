import { belongsTo, BelongsTo, column } from '@ioc:Adonis/Lucid/Orm';
import { DateTime } from 'luxon';
import Admin from './Admin';
import BaseNumberIdModel from './BaseNumberIdModel';
import BatchUpdate from './BatchUpdate';
import Document from './Document';

export default class BatchUpdateLog extends BaseNumberIdModel {
  public static table = 'tbl_batch_update_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public batchId: number;

  @belongsTo(() => BatchUpdate, {
    localKey: 'id',
    foreignKey: 'batchId',
  })
  public batch: BelongsTo<typeof BatchUpdate>;

  @column()
  public documentId: number;

  @belongsTo(() => Document)
  public document: BelongsTo<typeof Document>;

  @column()
  public adminId: number;

  @belongsTo(() => Admin, {
    localKey: 'id',
    foreignKey: 'adminId',
  })
  public admin: BelongsTo<typeof Admin>;

  @column()
  public success: boolean;

  @column()
  public error: boolean;

  @column()
  public errorAt: DateTime;

  @column()
  public errorDetails: string;
}
