import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';

export enum ErrorTypeEnum {
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  API_ERROR = 'API_ERROR',
}
export default class SbmUserRetentionBatchUpdateRow extends BaseNumberIdModel {
  public static table = 'tbl_sbm_user_retention_batch_update_rows';

  @column()
  public logId: number;

  @column()
  public customerCode: string;

  @column()
  public srNumber: string;

  @column()
  public description: string;

  @column()
  public response: string;

  @column()
  public success: boolean;

  @column()
  public error: boolean;

  @column()
  public errorType: ErrorTypeEnum | null;

  @column()
  public retryCount: number;
}
