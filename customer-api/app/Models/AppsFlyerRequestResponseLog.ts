import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { LenderEnum } from 'Contracts/enums/Lender';

export default class AppsFlyerRequestResponseLog extends BaseNumberIdModel {
  public static table = 'tbl_apps_flyer_request_response_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public step: string;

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

  @column()
  public customerId: number;

  @column()
  public lenderId: LenderEnum;
}
