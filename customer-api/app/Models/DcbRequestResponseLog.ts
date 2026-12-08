import { BelongsTo, belongsTo, column } from '@ioc:Adonis/Lucid/Orm';
import Customer from './Customer';
import { DcbSpenseModuleEnum, DcbSpenseStepEnum } from 'Contracts/enums/DcbSpense';
import BaseNumberIdModel from './BaseNumberIdModel';
import { ResponseStatusEnum } from 'Contracts/enums/Core';

export default class DcbRequestResponseLog extends BaseNumberIdModel {
  public static table = 'tbl_dcb_request_response_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public customerId: number;

  @column()
  public step: DcbSpenseStepEnum;

  @belongsTo(() => Customer)
  public customer: BelongsTo<typeof Customer>;

  @column()
  public module: DcbSpenseModuleEnum;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public request: any;

  @column()
  public requestRaw: string;

  @column()
  public requestEncrypted: Record<string, unknown>;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public response: any;

  @column()
  public responseRaw: string;

  @column()
  public responseEncrypted: Record<string, unknown>;

  @column()
  public errorDetails: string;

  @column()
  public responseTime: number;

  @column()
  public status: ResponseStatusEnum;
}
