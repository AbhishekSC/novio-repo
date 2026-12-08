import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { MtuzoStepEnum, MzutoApiStatusEnum } from 'App/Libraries/Mtuzo/contract/enums';

export default class MtuzoRequestResponseLog extends BaseNumberIdModel {
  public static table = 'tbl_mtuzo_request_response_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public customerId: number;

  @column()
  public step: MtuzoStepEnum;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public request: any;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public requestRaw: any;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public response: any;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public responseRaw: any;

  @column()
  public status: MzutoApiStatusEnum;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public errorDetails: any;

  @column()
  public responseTime: number;
}
