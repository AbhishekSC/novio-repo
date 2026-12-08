import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';

export default class OnArrivalLog extends BaseNumberIdModel {
  public static table = 'tbl_on_arrival_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public customerId: number;

  @column()
  public bookingTransactionId: number;

  @column()
  public endpoint: string;

  @column()
  public method: string;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public requestHeaders: Record<string, any>;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public requestPayload: Record<string, any>;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public responsePayload: Record<string, any>;

  @column()
  public responseStatusCode: number;

  @column()
  public responseTimeMs: number;

  @column()
  public error: boolean;

  @column()
  public errorMessage: string;
}
