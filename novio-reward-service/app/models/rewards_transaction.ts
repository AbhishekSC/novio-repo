import { BaseModel, column, belongsTo } from '@adonisjs/lucid/orm';
import type { BelongsTo } from '@adonisjs/lucid/types/relations';
 '@adonisjs/lucid/types/relations';
import BookingTransaction from '#models/booking_transaction';
import { DateTime } from 'luxon';
import {
  RewardsTransactionPurposeEnum,
  RewardsTransactionStatusEnum,
  RewardsTransactionTypeEnum,
} from '#contracts/enums/rewards';

export type RewardsTransactionMetaType = Partial<{
  voucher: Record<string, unknown>;
  tier: string;
  milestone: number;
  remark: string;
  upiTransactionId: string;
  upiTransactionAmount: number;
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
  // OnArrival-only — dedup key for refundSpentCoins' partial/cumulative
  // refunds: each refundReference is applied at most once, so a retried
  // call (same reference) is a safe no-op instead of double-refunding.
  appliedRefundReferences: string[];
}>;

export default class RewardsTransaction extends BaseModel {
  public static readonly table = 'tbl_rewards_transactions';

  @column({ isPrimary: true })
  declare id: number;

  @column()
  declare customerId: number;

  @column()
  declare voucherId: string | null;

  @column()
  declare type: RewardsTransactionTypeEnum;

  // Plain varchar in the real system too — Promo-purpose rows (referral,
  // milestone bonus) store a free-text label here instead of a RewardsSourceEnum value.
  @column()
  declare source: string | null;

  @column()
  declare displayMessage: string | null;

  @column()
  declare amount: number | null;

  @column()
  declare coins: number;

  @column()
  declare status: RewardsTransactionStatusEnum;

  @column()
  declare isCoinsRefunded: boolean;

  @column()
  declare balanceBefore: number | null;

  @column()
  declare balanceAfter: number | null;

  @column()
  declare refundedCoins: number | null;

  @column()
  declare purpose: RewardsTransactionPurposeEnum | null;

  // cross-service reference to novio-api's PaymentTransaction, via the stable orderId
  @column()
  declare orderId: string | null;

  @column()
  declare upiTransactionId: string | null;

  @column()
  declare meta: RewardsTransactionMetaType | null;

  @column()
  declare isDeleted: boolean;

  @column.dateTime()
  declare earnedDate: DateTime | null;

  @column()
  declare dcbTransactionId: string | null;

  @column()
  declare dcbEntityId: string | null;

  // Idempotency key for PROMO_EARNED credits (registration/referral/
  // milestone) — a caller-supplied unique-per-grant reference, since promo
  // credits have no natural transaction id of their own the way UPI/DCB do.
  @column()
  declare sourceReference: string | null;

  // Original customer-api row id, set only by the one-time historical backfill.
  @column()
  declare legacyId: number | null;

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime;

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  declare updatedAt: DateTime;

  @belongsTo(() => BookingTransaction, { foreignKey: 'bookingTransactionId' })
  declare bookingTransaction: BelongsTo<typeof BookingTransaction>;
}
