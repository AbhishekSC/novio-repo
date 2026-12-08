import { belongsTo, BelongsTo, column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { DateTime } from 'luxon';
import Admin from './Admin';
import Document from './Document';

export default class CustomerSpendVoucherQueueLog extends BaseNumberIdModel {
  public static table = 'tbl_customer_spend_voucher_queue_logs';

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
