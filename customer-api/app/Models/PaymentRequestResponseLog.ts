import { column } from '@ioc:Adonis/Lucid/Orm';

import BaseNumberIdModel from './BaseNumberIdModel';
import { AirpayStepEnum } from 'App/Libraries/Airpay/contracts';
import { PayuStepEnum } from 'App/Libraries/Payu/contracts';
import { PaymentGatewayEnum } from 'Contracts/enums/OnArrival';

export default class PaymentRequestResponseLog extends BaseNumberIdModel {
  public static table = 'tbl_payment_request_response_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public customerId: number;

  @column()
  public step: AirpayStepEnum | PayuStepEnum;

  @column()
  public transactionId: number;

  @column()
  public paymentGateway: PaymentGatewayEnum;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public request: any;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public requestRaw: any;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public response: any;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public responseRaw: any;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public errorDetails: any;

  @column()
  public responseTime: number;
}
