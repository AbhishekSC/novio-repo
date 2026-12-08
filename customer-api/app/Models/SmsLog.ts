import { DateTime } from 'luxon';
import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { SmsProviderEnum } from 'Contracts/enums/Sms';
import { SmsTemplateEnum } from 'Contracts/enums/SmsTemplateEnum';

export enum SmsTypeEnum {
  TRANSACTION = 'TRANSACTION',
  OTP = 'OTP',
}

// existing model
export default class SmsLog extends BaseNumberIdModel {
  public static table = 'tbl_sms_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public template: SmsTemplateEnum;

  @column()
  public mobile: number;

  @column()
  public text: string;

  @column()
  public type: SmsTypeEnum;

  @column()
  public provider: SmsProviderEnum;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public params: any;

  @column()
  public sent: boolean;

  @column()
  public sentAt: DateTime;

  @column()
  public responseRaw: string;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public response: any;

  @column()
  public error: boolean;

  @column()
  public errorAt: DateTime;

  @column()
  public errorDetails: string;
}
