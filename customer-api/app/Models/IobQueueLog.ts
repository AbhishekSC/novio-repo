import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { DateTime } from 'luxon';
import { IobQueueLogStepEnum } from 'Contracts/enums/Iob';

export default class IobQueueLog extends BaseNumberIdModel {
  public static table = 'tbl_iob_queue_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  public static connection = 'iob';

  @column()
  public iobCustomerDetailId: number;

  @column()
  public customerId: number;

  @column()
  public step: IobQueueLogStepEnum;

  @column()
  public params: Partial<{
    iobRazorpayOrderId: number;
    appVersion: string;
  }>;

  @column()
  public processed: boolean;

  @column()
  public error: boolean;

  @column()
  public errorAt: DateTime;

  @column()
  public errorDetails: string;

  @column()
  public retryCount: number;
}
