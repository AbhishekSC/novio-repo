import { BelongsTo, belongsTo, column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { OnArrivalWebhookTypeEnum } from 'App/Libraries/OnArrival/contracts';
import Customer from './Customer';

export default class OnArrivalRequestResponseLog extends BaseNumberIdModel {
  public static table = 'tbl_on_arrival_request_response_logs';

  @column()
  public webhookType: OnArrivalWebhookTypeEnum;

  @column()
  public customerId: number;

  @column()
  public bookingTransactionId: number;

  @column()
  public refundSubTransactionId?: number;

  @column()
  //eslint-disable-next-line @typescript-eslint/no-explicit-any
  public request: Record<string, any>;

  @column()
  public requestRaw: string;

  @column()
  public responseRaw: string;

  @column()
  //eslint-disable-next-line @typescript-eslint/no-explicit-any
  public response: Record<string, any>;

  @column()
  public responseTime: number;

  @column()
  public statusCode: number;

  @belongsTo(() => Customer)
  public customer: BelongsTo<typeof Customer>;
}
