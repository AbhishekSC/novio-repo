import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import { CleverTapSbmEventEnum } from 'App/Libraries/CleverTapSbm/contract/enums';

export enum CleverTapEventTypeEnum {
  UPLOAD_EVENT = 'UPLOAD_EVENT',
  UPLOAD_PROFILE = 'UPLOAD_PROFILE',
}

export default class CleverTapRequestResponseLog extends BaseNumberIdModel {
  public static table = 'tbl_clevertap_request_response_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public customerId: number | null;

  @column()
  public type: CleverTapEventTypeEnum;

  @column()
  public step: CleverTapEventEnum | CleverTapSbmEventEnum | string;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public request: any;

  @column()
  public requestRaw: string;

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
