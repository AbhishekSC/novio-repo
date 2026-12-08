import { column } from '@ioc:Adonis/Lucid/Orm';
import { DateTime } from 'luxon';
import BaseNumberIdModel from './BaseNumberIdModel';

export default class WhatsappOptinLog extends BaseNumberIdModel {
  public static table = 'tbl_whatsapp_optin_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public mobile: number;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public params: any;

  @column()
  public success: boolean;

  @column()
  public successAt: DateTime;

  @column()
  public responseRaw: string;

  @column()
  public response: string;

  @column()
  public error: boolean;

  @column()
  public errorAt: DateTime;

  @column()
  public errorDetails: string;
}
