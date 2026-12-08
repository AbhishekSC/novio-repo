import { BaseModel, column } from '@adonisjs/lucid/orm';
import { DateTime } from 'luxon';

export type RewardsTransactionReprocessMetaType = Partial<{
  paymentTransactionStatus: string;
  rewardTransactionStatus: string;
  isPaymentAmountRefunded: boolean;
  isRewardCoinsRefunded: boolean;
  voucherMaster: Record<string, unknown>;
}>;

export default class RewardsTransactionReprocessQueueLog extends BaseModel {
  public static readonly table = 'tbl_rewards_transaction_reprocess_queue_logs';

  @column({ isPrimary: true })
  declare id: number;

  @column()
  declare customerId: number;

  @column()
  declare voucherId: string | null;

  // cross-service reference to novio-api's PaymentTransaction, via the stable orderId
  // (not the numeric PaymentTransaction.id, which reward-service can't dereference)
  @column()
  declare orderId: string;

  @column()
  declare processed: boolean;

  @column.dateTime()
  declare processedAt: DateTime | null;

  @column()
  declare error: boolean;

  @column.dateTime()
  declare errorAt: DateTime | null;

  @column()
  declare meta: RewardsTransactionReprocessMetaType | null;

  @column()
  declare errorDetails: Record<string, unknown> | null;

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime;

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  declare updatedAt: DateTime;
}
