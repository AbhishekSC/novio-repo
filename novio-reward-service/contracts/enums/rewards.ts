// Mirrors customer-api's contracts/enums/Rewards.ts exactly, for the fields
// relevant to Coin Ledger (Booking/Milestone/Flight-specific values omitted —
// out of scope for this phase, matching the confirmed Coins+Voucher scoping).

export enum RewardsSourceEnum {
  SBM = 'SBM',
  UPI = 'UPI',
  DCB = 'DCB',
  IOB = 'IOB',
  FLIGHTS = 'FLIGHTS',
}

export enum RewardsTransactionTypeEnum {
  DEBIT = 'DEBIT',
  CREDIT = 'CREDIT',
}

// The real enum also has PAYMENT_SUCCESS/PARTIALLY_REFUNDED/FULLY_REFUNDED,
// which customer-api's own comments mark as OnArrival-booking-specific —
// out of scope here, matching the same OnArrival deferral as everywhere else.
export enum RewardsTransactionStatusEnum {
  IN_PROGRESS = 'IN_PROGRESS',
  REFUND_INITIATED = 'REFUND_INITIATED',
  REFUND_SUCCESS = 'REFUND_SUCCESS',
  PAYMENT_SUCCESS = 'PAYMENT_SUCCESS',
  PARTIALLY_REFUNDED = 'PARTIALLY_REFUNDED',
  FULLY_REFUNDED = 'FULLY_REFUNDED',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
}

export enum RewardsTransactionPurposeEnum {
  VOUCHER_PURCHASE = 'VOUCHER_PURCHASE',
  REWARDS_EARNED = 'REWARDS_EARNED',
  REFUND = 'REFUND',
  UPI_P2M_EARNED = 'UPI_P2M_EARNED',
  UPI_P2P_EARNED = 'UPI_P2P_EARNED',
  UPI_CO_BRAND_P2M_EARNED = 'UPI_CO_BRAND_P2M_EARNED',
  PROMO_EARNED = 'PROMO_EARNED',
  PROMO_EXPIRED = 'PROMO_EXPIRED',
  FLIGHT_BOOKING = 'FLIGHT_BOOKING',
  HOTEL_BOOKING = 'HOTEL_BOOKING',
  FLIGHT_EARNED = 'FLIGHT_EARNED',
  HOTEL_EARNED = 'HOTEL_EARNED',
}

export enum RewardsSummaryStatusEnum {
  ACTIVE = 'ACTIVE',
  EXPIRED = 'EXPIRED',
  UTILIZED = 'UTILIZED',
}

export enum RewardsSummaryTypeEnum {
  PROMOTIONAL = 'PROMOTIONAL',
  USAGE = 'USAGE',
}

// Ported from customer-api's app/Models/RewardsSubTransaction.ts for the
// OnArrival booking-refund migration.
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
