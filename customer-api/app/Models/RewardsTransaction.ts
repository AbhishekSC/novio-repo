import {
  RewardsTransactionPurposeEnum,
  RewardsTransactionStatusEnum,
  RewardsTransactionTypeEnum,
} from 'Contracts/enums/Rewards';
import BaseNumberIdModel from './BaseNumberIdModel';
import { BelongsTo, belongsTo, column, ModelAttributes } from '@ioc:Adonis/Lucid/Orm';
import Customer from './Customer';
import VoucherMaster from './VoucherMaster';
import PaymentTransaction from './PaymentTransaction';
import BookingTransaction from './BookingTransaction';

export type RewardsTransactionMetaType = Partial<{
  voucher: ModelAttributes<VoucherMaster>;
  tier: string;
  milestone: number;
  remark: string;
  dcbEarnedRewards: {
    rowId: number;
    transactionId: string;
    entityId: string;
    fromDate: string;
    toDate: string;
    reportingDate: string;
    rowNumber: number;
    fileLogId?: number;
  };
  bookingTransactionId: number;
  bookingReference: string;
}>;

export default class RewardsTransaction extends BaseNumberIdModel {
  public static table = 'tbl_rewards_transactions';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public customerId: number;

  @column()
  public voucherId: string;

  @column()
  public bookingTransactionId: number;

  @column()
  public type: RewardsTransactionTypeEnum;

  @column()
  public source: string;

  @column()
  public displayMessage: string;

  @column()
  public amount: number;

  @column()
  public coins: number;

  @column()
  public status: RewardsTransactionStatusEnum;

  @column()
  public isCoinsRefunded: boolean;

  @column()
  public balanceBefore: number;

  @column()
  public balanceAfter: number;

  @column()
  public refundedCoins: number;

  @column()
  public purpose: RewardsTransactionPurposeEnum;

  @column()
  public transactionId: number;

  @column()
  public upiTransactionId: string;

  @column()
  public meta: RewardsTransactionMetaType;

  @column()
  public isDeleted: boolean;

  @column()
  public earnedDate: Date;

  // DCB Earned Rewards specific columns
  @column()
  public dcbTransactionId: string;

  @column()
  public dcbEntityId: string;

  @belongsTo(() => Customer)
  public customer: BelongsTo<typeof Customer>;

  @belongsTo(() => PaymentTransaction, { foreignKey: 'transactionId' })
  public paymentTransaction: BelongsTo<typeof PaymentTransaction>;

  @belongsTo(() => BookingTransaction, {
    foreignKey: 'bookingTransactionId',
  })
  public bookingTransaction: BelongsTo<typeof BookingTransaction>;
}
