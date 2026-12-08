import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { NovioScoreApiStatusEnum, NovioScoreStepEnum } from 'App/Libraries/NovioScore/contracts/enum/core';

export default class NovioScoreRequestResponseLog extends BaseNumberIdModel {
  public static table = 'tbl_novio_score_request_response_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public customerId: number;

  @column()
  public adminId: number;

  @column()
  public step: NovioScoreStepEnum;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public request: any;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public response: any;

  @column()
  public status: NovioScoreApiStatusEnum;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public errorDetails: any;

  @column()
  public responseTime: number;
}
