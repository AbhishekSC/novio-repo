import { column } from '@ioc:Adonis/Lucid/Orm';

export type CustomerRewardsRequestResponseLogMetaType = Partial<{
  hubbleRequestId: string;
}>;
import { EdenRedStepEnum, HubbleStepEnum, QwikCilverStepEnum, VoucherPartnerEnum } from 'Contracts/enums/Vouchers';
import BaseNumberIdModel from './BaseNumberIdModel';

export default class CustomerRewardsRequestResponseLog extends BaseNumberIdModel {
  public static table = 'tbl_customer_rewards_request_response_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public customerId: number;

  @column()
  public voucherId: string;

  @column()
  public transactionId: number;

  @column()
  public step: EdenRedStepEnum | QwikCilverStepEnum | HubbleStepEnum;

  @column()
  public voucherPartner: VoucherPartnerEnum;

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
  public errorCode: string;

  @column()
  public httpStatus: number;

  @column()
  public responseTime: number;

  @column()
  public meta: CustomerRewardsRequestResponseLogMetaType | null;
}
