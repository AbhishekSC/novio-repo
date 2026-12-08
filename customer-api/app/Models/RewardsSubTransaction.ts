import { BelongsTo, belongsTo, column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import RewardsTransaction from './RewardsTransaction';

export enum RewardsSubTransactionTypeEnum {
  DEBIT = 'DEBIT',
  CREDIT = 'CREDIT',
}

export enum RewardsSubTransactionPurposeEnum {
  REDEMPTION = 'REDEMPTION',
  REFUND = 'REFUND',
}

export enum RewardsSubTransactionStatusEnum {
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
}

export type RewardsSubTransactionMetaType = Partial<{
  bookingTransactionId: number;
  refundPercentage: number;
  refundAmount: number;
  refundDate: string;
}>;

export default class RewardsSubTransaction extends BaseNumberIdModel {
  public static table = 'tbl_rewards_sub_transactions';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public customerId: number;

  @column()
  public bookingTransactionId: number;

  @column()
  public rewardsTransactionId: number;

  @column()
  public type: RewardsSubTransactionTypeEnum;

  @column()
  public refundId: string;

  @column()
  public coins: number;

  @column()
  public purpose: RewardsSubTransactionPurposeEnum;

  @column()
  public status: RewardsSubTransactionStatusEnum;

  @column()
  public balanceBefore: number;

  @column()
  public balanceAfter: number;

  @column()
  public meta: RewardsSubTransactionMetaType;

  @belongsTo(() => RewardsTransaction)
  public rewardsTransaction: BelongsTo<typeof RewardsTransaction>;
}
