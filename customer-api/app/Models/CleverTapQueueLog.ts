import { DateTime } from 'luxon';
import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import { CleverTapSbmEventEnum } from 'App/Libraries/CleverTapSbm/contract/enums';

export default class CleverTapQueueLog extends BaseNumberIdModel {
  public static table = 'tbl_clevertap_queue_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public step: CleverTapEventEnum | CleverTapSbmEventEnum;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public params: any;

  @column()
  public sent: boolean;

  @column()
  public sentAt: DateTime;

  @column()
  public responseRaw: string;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public response: any;

  @column()
  public error: boolean;

  @column()
  public errorAt: DateTime;

  @column()
  public errorDetails: string;

  @column()
  public retryCount: number;
}
