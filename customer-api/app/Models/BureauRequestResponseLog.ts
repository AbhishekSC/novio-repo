import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { DateTime } from 'luxon';
import { BureauStepEnum } from 'Contracts/enums/Bureau';

export type BureauRequestResponseLogMetaType = {
  responseTimeInMs: number;
};

export default class BureauRequestResponseLog extends BaseNumberIdModel {
  public static table = 'tbl_bureau_request_response_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public step: BureauStepEnum;

  @column()
  public customerRegistrationId: number;

  @column()
  public customerId: number;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public request: any;

  @column()
  public requestRaw: string;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public response: any;

  @column()
  public responseRaw: string;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public errorDetails: any;

  @column()
  public archived: boolean;

  @column()
  public consent: boolean;

  @column()
  public consentDate: DateTime;

  @column()
  public isCrif: boolean;

  @column()
  public meta: BureauRequestResponseLogMetaType;
}
