import { BelongsTo, belongsTo, column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import Document from './Document';
import Admin from './Admin';
import { DateTime } from 'luxon';

export default class SbmCustomerWelcomeOfferQueueLog extends BaseNumberIdModel {
  public static table = 'tbl_sbm_customer_welcome_offer_queue_logs';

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

  @column()
  public errorAt: DateTime;

  @column()
  public errorDetails: string;
}
