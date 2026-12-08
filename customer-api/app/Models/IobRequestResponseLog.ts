import { column } from '@ioc:Adonis/Lucid/Orm';

import BaseNumberIdModel from './BaseNumberIdModel';
import { IobApiStepEnum } from 'Contracts/enums/Iob';
import { IobTokenStepEnum } from 'App/Libraries/Lenders/IOB/contracts/enum';

export default class IobRequestResponseLog extends BaseNumberIdModel {
  public static table = 'tbl_iob_request_response_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  public static connection = 'iob';

  @column()
  public customerId: number;

  @column()
  public iobCustomerDetailId: number;

  @column()
  public step: IobApiStepEnum | IobTokenStepEnum;

  @column()
  public request: Record<string, unknown>;

  @column()
  public response: Record<string, unknown>;

  @column()
  public requestRaw: string;

  @column()
  public responseRaw: string;

  @column()
  public requestEncrypted: string;

  @column()
  public responseEncrypted: string;

  @column()
  public errorDetails: string;

  @column()
  public responseTime: number;

  @column()
  public meta: Record<string, unknown>;
}
