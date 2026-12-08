import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';

export enum MixPanelEventTypeEnum {
  UPLOAD_EVENT = 'UPLOAD_EVENT',
  UPLOAD_PROFILE = 'UPLOAD_PROFILE',
}

export default class MixPanelRequestResponseLog extends BaseNumberIdModel {
  public static table = 'tbl_mix_panel_request_response_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public customerId: number;

  @column()
  public step: MixPanelEventsEnum | string;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public request: any;

  @column()
  public requestRaw: string;

  @column()
  public type: MixPanelEventTypeEnum;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public response: any;

  @column()
  public responseRaw: string;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public errorDetails: any;

  @column()
  public responseTime: number;
}
