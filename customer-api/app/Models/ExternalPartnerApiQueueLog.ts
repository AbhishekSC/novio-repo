import { DateTime } from 'luxon';
import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { ThriweStepEnum } from 'App/Libraries/Thriwe/contract/enum';
import { MtuzoStepEnum } from 'App/Libraries/Mtuzo/contract/enums';
import { ExternalPartnerNameEnum } from 'App/Queues/ExternalPartnerApiQueue';

export default class ExternalPartnerApiQueueLog extends BaseNumberIdModel {
  public static table = 'tbl_external_partner_api_queue_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public step: ThriweStepEnum | MtuzoStepEnum;

  @column()
  public partnerName: ExternalPartnerNameEnum;

  @column()
  public requestResponseLogId: number;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public request: any;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public response: any;

  @column()
  public processed: boolean;

  @column()
  public processedAt: DateTime;

  @column()
  public error: boolean;

  @column()
  public errorAt: DateTime;

  @column()
  public errorDetails: string;

  @column()
  public retryCount: number;
}
