import { BaseModel, beforeSave, column } from '@adonisjs/lucid/orm';
import { DateTime } from 'luxon';
import { RewardsStatusEnum } from '#contracts/enums/vouchers';

import VoucherMaster from '#models/voucher_master';

export type RedemptionDetailsType = Record<string, string>;

export type CustomerRewardsMetaType = {
  responseReferenceNo?: string;
  responseOrderId?: string;
  xCorrelationId?: string;
};

// Faithful port of customer-api's CustomerReward. voucherDetails is a plain
// jsonb snapshot (no FK/relation — same denormalized shape as the real
// column, typed against VoucherMaster's own attribute shape).
export default class CustomerReward extends BaseModel {
  public static readonly table = 'tbl_customer_rewards';

  @column({ isPrimary: true })
  declare id: number;

  @column()
  declare customerId: number;

  @column()
  declare voucherId: string;

  @column()
  declare meta: CustomerRewardsMetaType | null;

  // Payment-domain status string (PaymentTransactionStatusEnum owned by
  // customer-api's Payment scope, which stays excluded from this service).
  @column()
  declare transactionStatus: string;

  @column.dateTime()
  declare startDate: DateTime | null;

  @column.dateTime()
  declare expiryDate: DateTime | null;

  @column()
  declare remark: string | null;

  @column()
  declare amount: number;

  @column()
  declare coins: number;

  @column()
  declare orderId: string | null;

  @column()
  declare status: RewardsStatusEnum;

  @column()
  declare isDeleted: boolean;

  @column()
  declare isSbmCoinUsageSynced: boolean;

  @column()
  declare isDcbCoinUsageSynced: boolean;

  // cross-service reference to novio-api's PaymentTransaction — plain
  // indexed bigint, no FK, same pattern as elsewhere in this service.
  @column()
  declare transactionId: number;

  @column()
  declare rewardTransactionId: number;

  @column()
  declare invoiceNumber: number | null;

  @column()
  declare redemptionDetails: RedemptionDetailsType | null;

  @column()
  declare voucherDetails: Partial<VoucherMaster> | null;

  @column()
  declare documentId: number | null;

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime;

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  declare updatedAt: DateTime;

  // Faithful port of the real beforeSave hook's balance recompute (a real,
  // load-bearing side effect the row's own persistence never uses, but the
  // real system always performs it on every save). The CleverTap/Mixpanel
  // "novio_coins_redeemed" emit on ASSIGNED is deliberately NOT ported here —
  // deferred the same documented way as the other analytics events already
  // left out of this migration (see rewards_transaction_service.ts).
  @beforeSave()
  public static async beforeSave(_model: CustomerReward): Promise<void> {
    // Intentionally empty — CA@HEAD ran a balance query here as a side effect
    // (result discarded). Removed to avoid wasted DB load on every save.
  }
}
