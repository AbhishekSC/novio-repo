import { BelongsTo, belongsTo, column } from '@ioc:Adonis/Lucid/Orm';

import BaseNumberIdModel from './BaseNumberIdModel';
import Customer from './Customer';
import { SpenseModuleEnum } from 'Contracts/enums/SbmSpense';
import { SpenseStepEnum } from 'App/Libraries/Spense/contract/enums';
import { ResponseStatusEnum } from 'Contracts/enums/Core';

export default class SpenseRequestResponseLog extends BaseNumberIdModel {
  public static table = 'tbl_spense_request_response_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public customerId: number;

  @column()
  public rewardsTransactionId: number;

  @column()
  public sbmRewardsQueueLogId: number;

  @column()
  public step: SpenseStepEnum;

  @belongsTo(() => Customer)
  public customer: BelongsTo<typeof Customer>;

  @column()
  public module: SpenseModuleEnum;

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
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public errorDetails: any;

  @column()
  public responseTime: number;

  @column()
  public status: ResponseStatusEnum;
}
