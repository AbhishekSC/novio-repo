import { BaseModel, column } from '@adonisjs/lucid/orm';
import { DateTime } from 'luxon';
import { EdenRedStepEnum, HubbleStepEnum, QwikCilverStepEnum, VoucherPartnerEnum } from '#contracts/enums/vouchers';

export type CustomerRewardsRequestResponseLogMetaType = Partial<{
  hubbleRequestId: string;
}>;

// Raw vendor (Edenred/Qwikcilver/Hubble) API audit log — the vendor calls
// themselves now also run here (the whole assignment worker moved to this
// service), so these are local, in-process writes, not remote HTTP logging.
export default class CustomerRewardsRequestResponseLog extends BaseModel {
  public static readonly table = 'tbl_customer_rewards_request_response_logs';

  @column({ isPrimary: true })
  declare id: number;

  @column()
  declare customerId: number;

  @column()
  declare voucherId: string;

  @column()
  declare transactionId: number;

  @column()
  declare step: EdenRedStepEnum | QwikCilverStepEnum | HubbleStepEnum;

  @column()
  declare voucherPartner: VoucherPartnerEnum;

  @column()
  declare request: unknown;

  @column()
  declare requestRaw: string | null;

  @column()
  declare response: unknown;

  @column()
  declare responseRaw: string | null;

  @column()
  declare errorDetails: unknown;

  @column()
  declare errorCode: string | null;

  @column()
  declare httpStatus: number | null;

  @column()
  declare responseTime: number | null;

  @column()
  declare meta: CustomerRewardsRequestResponseLogMetaType | null;

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime;

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  declare updatedAt: DateTime;
}
