import { DateTime } from 'luxon';
import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { EmailTemplateEnum } from 'Contracts/enums/EmailTemplateEnum';

export type EmailLogParams = {
  cc?: string | string[];
  bcc?: string | string[];
  attachments?: string | string[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [key: string]: any;
};

export default class EmailLog extends BaseNumberIdModel {
  public static table = 'tbl_email_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public template: EmailTemplateEnum;

  @column()
  public email: string;

  @column()
  public subject: string;

  @column()
  public html: string;

  @column()
  public text: string;

  @column()
  public params: EmailLogParams;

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
