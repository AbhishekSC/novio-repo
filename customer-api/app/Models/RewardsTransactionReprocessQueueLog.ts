import { DateTime } from 'luxon';
import { column, ModelAttributes } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { PaymentTransactionStatusEnum } from 'Contracts/enums/Customer';
import { RewardsTransactionStatusEnum } from 'Contracts/enums/Rewards';
import VoucherMaster from './VoucherMaster';

type RewardsTransactionReprocessMetaType = Partial<{
  paymentTransactionStatus: PaymentTransactionStatusEnum;
  rewardTransactionStatus: RewardsTransactionStatusEnum;
  orderId: string;
  isPaymentAmountRefunded: boolean;
  isRewardCoinsRefunded: boolean;
  voucherMaster: ModelAttributes<VoucherMaster>;
}>;

export default class RewardsTransactionReprocessQueueLog extends BaseNumberIdModel {
  public static table = 'tbl_rewards_transaction_reprocess_queue_logs';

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
  public processed: boolean;

  @column()
  public processedAt: DateTime;

  @column()
  public error: boolean;

  @column()
  public errorAt: DateTime;

  @column()
  public meta: RewardsTransactionReprocessMetaType;

  @column()
  public errorDetails: Record<string, unknown>;
}
