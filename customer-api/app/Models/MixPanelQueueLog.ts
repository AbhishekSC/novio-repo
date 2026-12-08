import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { DateTime } from 'luxon';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';

export default class MixPanelQueueLog extends BaseNumberIdModel {
  public static table = 'tbl_mix_panel_queue_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public step: MixPanelEventsEnum;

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
