import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { BureauServiceStepEnum } from 'App/Libraries/BureauApiService/contracts/enums';
import { BureauServiceStatusEnum } from 'Contracts/enums/Bureau';

export default class BureauServiceRequestResponseLog extends BaseNumberIdModel {
  public static table = 'tbl_bureau_service_request_response_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public customerId: number;

  @column()
  public step: BureauServiceStepEnum;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public request: any;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public response: any;

  @column()
  public status: BureauServiceStatusEnum;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public errorDetails: any;

  @column()
  public responseTime: number;
}
