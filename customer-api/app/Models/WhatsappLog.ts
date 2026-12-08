import { column } from '@ioc:Adonis/Lucid/Orm';
import { WhatsappTemplateEnum } from 'Contracts/enums/WhatsappTemplateEnum';
import { DateTime } from 'luxon';
import BaseNumberIdModel from './BaseNumberIdModel';

export default class WhatsappLog extends BaseNumberIdModel {
  public static table = 'tbl_whatsapp_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public template: WhatsappTemplateEnum;

  @column()
  public mobile: number;

  @column()
  public text: string;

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
