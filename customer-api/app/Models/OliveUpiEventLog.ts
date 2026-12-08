import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';

export default class OliveUpiEventLog extends BaseNumberIdModel {
  public static table = 'tbl_olive_upi_event_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public customerId: number;

  @column()
  public eventName: string | null;

  @column()
  public mode: string;

  @column()
  public eventData: Record<string, unknown>;
}
