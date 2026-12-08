import { column } from '@ioc:Adonis/Lucid/Orm';
import { GoogleApiStepEnum } from 'Contracts/enums/DeviceSecurity';
import { GooglePlayVerdictsResponseType } from 'Contracts/types/DeviceSecurity';
import BaseNumberIdModel from './BaseNumberIdModel';

export default class GoogleApiRequestResponseLog extends BaseNumberIdModel {
  public static table = 'tbl_google_api_request_response_logs';

  @column()
  public deviceId: string;

  @column()
  public step: GoogleApiStepEnum;

  @column()
  public request: Record<string, unknown>;

  @column()
  public requestRaw: string;

  @column()
  public response: Partial<GooglePlayVerdictsResponseType>;

  @column()
  public responseRaw: string;

  @column()
  public errorDetails: Record<string, unknown>;

  @column()
  public responseTime: number;
}
