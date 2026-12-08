import { BelongsTo, belongsTo, column } from '@ioc:Adonis/Lucid/Orm';
import { DateTime } from 'luxon';
import Admin from './Admin';
import BaseNumberIdModel from './BaseNumberIdModel';
import Document from './Document';

export default class SpendVoucherCodeQueueLog extends BaseNumberIdModel {
  public static table = 'tbl_spend_voucher_code_queue_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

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
  public isCompleted: boolean;

  @column()
  public error: boolean;

  @column.dateTime()
  public errorAt: DateTime | null;

  @column()
  public errorDetails: string | null;
}
