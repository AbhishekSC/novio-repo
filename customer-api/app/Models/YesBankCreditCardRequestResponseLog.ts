import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { ApiResponseMeta, YesBankCreditCardStepEnum } from 'App/Libraries/Lenders/YBL/CreditCard/contract/enums';

export default class YesBankCreditCardRequestResponseLog extends BaseNumberIdModel {
  public static table = 'tbl_yes_bank_credit_card_request_response_logs';

  @column()
  public customerId: number;

  @column()
  public step: YesBankCreditCardStepEnum;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public request: any;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public requestRaw: any;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public encryptedRequest: any;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public response: any;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public responseRaw: any;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public encryptedResponse: any;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public errorDetails: any;

  @column()
  public responseTime: number;

  @column()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public meta: ApiResponseMeta;
}
