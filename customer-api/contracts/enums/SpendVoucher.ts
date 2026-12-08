export enum SpendVoucherTypeEnum {
  FUEL = 'FUEL',
  SHOPPING = 'SHOPPING',
}

export enum SpendVoucherRedemptionTypeEnum {
  MONTHLY = 'MONTHLY',
  ONE_TIME = 'ONE_TIME',
}

export enum SpendVoucherCodeStatusEnum {
  UNASSIGNED = 'UNASSIGNED',
  ASSIGNED = 'ASSIGNED',
  AVAILED = 'AVAILED',
  EXPIRED = 'EXPIRED',
}

export enum CustomerSpendVoucherStatusEnum {
  LOCKED = 'LOCKED',
  QUALIFIED = 'QUALIFIED',
  CLAIMED = 'CLAIMED',
  EXPIRED = 'EXPIRED',
  NOT_QUALIFIED = 'NOT_QUALIFIED',
  // Terminal state for a row superseded by a manual correction (e.g. spend-voucher:reassign) — never claimed, kept for history.
  CANCELLED = 'CANCELLED',
}

export enum SpendVoucherUploadStatusEnum {
  PENDING = 'PENDING',
  PROCESSING = 'PROCESSING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
}

export enum CustomerSpendVoucherStatusTagEnum {
  LOCKED = 'LOCKED',
  IN_PROGRESS = 'IN_PROGRESS',
  UNDER_REVIEW = 'UNDER_REVIEW',
  REWARDS_CONFIRMED = 'REWARDS_CONFIRMED',
  NOT_ELIGIBLE = 'NOT_ELIGIBLE',
  REWARD_RESERVED = 'REWARD_RESERVED',
  REWARD_CLAIMED = 'REWARD_CLAIMED',
  LAPSED = 'LAPSED',
  UNLOCKED = 'UNLOCKED',
  CLAIMED = 'CLAIMED',
  EXPIRED = 'EXPIRED',
  NOT_QUALIFIED = 'NOT_QUALIFIED',
}

export enum SpendVoucherFilterEnum {
  ACTIVE = 'ACTIVE',
  LOCKED = 'LOCKED',
  ALL = 'ALL',
  HISTORY = 'HISTORY',
}
