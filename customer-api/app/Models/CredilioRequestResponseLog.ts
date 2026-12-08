import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { CredilioApiStatusEnum, CredilioStepEnum } from 'App/Libraries/CredilioApi/contracts/enum/core';

export default class CredilioRequestResponseLog extends BaseNumberIdModel {
  public static table = 'tbl_credilio_request_response_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public customerId: number;

  @column()
  public customerRegistrationId: number;

  @column()
  public step: CredilioStepEnum;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public request: any;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public response: any;

  @column()
  public requestRaw: string;

  @column()
  public responseRaw: string;

  @column()
  public status: CredilioApiStatusEnum;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public errorDetails: any;

  @column()
  public responseTime: number;

  @column()
  public retryCount: number;
}
