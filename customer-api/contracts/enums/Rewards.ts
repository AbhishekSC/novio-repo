export enum RewardsCategoryFilterEnum {
  ALL = 'ALL',
  SHOPPING = 'SHOPPING',
  GROCERY = 'GROCERY',
  ELIGIBLE_AS_PER_NCOINS = 'ELIGIBLE_AS_PER_NCOINS',
  ENTERTAINMENT = 'ENTERTAINMENT',
  FOOD = 'FOOD',
  TRAVEL = 'TRAVEL',
  MOVIE = 'MOVIE',
  ONLINE_FOOD_BEVERAGE = 'Online F&B',
  GROCERY_DEPT_STORES = 'Grocery Dept. Stores',
}

export enum RewardSortKeyEnum {
  AMOUNT = 'amount',
  SAVINGS = 'savings',
  COINS = 'coins',
}

export enum RewardSortOrderEnum {
  DESC = 'desc',
  ASC = 'asc',
}

export enum RewardsTransactionTypeEnum {
  DEBIT = 'DEBIT',
  CREDIT = 'CREDIT',
}

export enum RewardsTransactionStatusEnum {
  IN_PROGRESS = 'IN_PROGRESS',
  PAYMENT_SUCCESS = 'PAYMENT_SUCCESS', // Payment confirmed, coins SPENT, awaiting booking confirmation
  REFUND_INITIATED = 'REFUND_INITIATED',
  REFUND_SUCCESS = 'REFUND_SUCCESS',
  PARTIALLY_REFUNDED = 'PARTIALLY_REFUNDED', // OnArrival: Partial refund completed (some coins returned)
  FULLY_REFUNDED = 'FULLY_REFUNDED', // OnArrival: Full refund completed (all coins returned)
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
}

export enum RewardsTransactionPurposeEnum {
  VOUCHER_PURCHASE = 'VOUCHER_PURCHASE',
  PROMO_EXPIRED = 'PROMO_EXPIRED',
  PROMO_EARNED = 'PROMO_EARNED',
  REWARDS_EARNED = 'REWARDS_EARNED',
  REFUND = 'REFUND',
  UPI_P2M_EARNED = 'UPI_P2M_EARNED',
  UPI_P2P_EARNED = 'UPI_P2P_EARNED',
  UPI_CO_BRAND_P2M_EARNED = 'UPI_CO_BRAND_P2M_EARNED',
  FLIGHT_BOOKING = 'FLIGHT_BOOKING', // debit transaction
  HOTEL_BOOKING = 'HOTEL_BOOKING', // debit transaction
  FLIGHT_EARNED = 'FLIGHT_EARNED', // credit transaction
  HOTEL_EARNED = 'HOTEL_EARNED', // credit transaction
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

export enum EdenRedErrorCodeEnum {
  ERV1001 = 'ERV1001',
  ERV1002 = 'ERV1002',
  ERV1003 = 'ERV1003',
  ERV1004 = 'ERV1004',
  ERV1005 = 'ERV1005',
  ERV1006 = 'ERV1006',
  ERV1100 = 'ERV1100',
  ERV1109 = 'ERV1109',
  ERV1200 = 'ERV1200',
  ERVMA0001 = 'ERVMA0001',
  ERVMA0002 = 'ERVMA0002',
  ERVMA0003 = 'ERVMA0003',
  ERVMA0004 = 'ERVMA0004',
  ERVMA0005 = 'ERVMA0005',
  ERVMA0006 = 'ERVMA0006',
  ERVMA0007 = 'ERVMA0007',
  ERVMA0008 = 'ERVMA0008',
  ERVMA0010 = 'ERVMA0010',
  ERVMA0011 = 'ERVMA0011',
  ERVMA0012 = 'ERVMA0012',
  ERVMA0020 = 'ERVMA0020',
  ERVMA0021 = 'ERVMA0021',
  ERVMA0029 = 'ERVMA0029',
  ERVMA0030 = 'ERVMA0030',
  ERVMA0032 = 'ERVMA0032',
  ERVMA0033 = 'ERVMA0033',
  ERVMA0035 = 'ERVMA0035',
  ERVMA0036 = 'ERVMA0036',
  ERVMA0037 = 'ERVMA0037',
  ERVMA0038 = 'ERVMA0038',
  ERVMA0039 = 'ERVMA0039',
  ERVMA0047 = 'ERVMA0047',
  ERVMA0063 = 'ERVMA0063',
  ERVMA0064 = 'ERVMA0064',
  ERVMA0068 = 'ERVMA0068',
  ERVMA0069 = 'ERVMA0069',
  ERVMA0070 = 'ERVMA0070',
  ERV9999 = 'ERV9999',
  ERV1009 = 'ERV1009',
}

export enum EdenRedErrorCategoryEnum {
  A = 'A',
  B = 'B',
  C = 'C',
  D = 'D',
  E = 'E',
  F = 'F',
}

export enum HttpStatusEnum {
  BAD_REQUEST = '400',
  UNAUTHORIZED = '401',
  NOT_FOUND = '404',
  INTERNAL_SERVER_ERROR = '500',
}

export enum RewardsEligibleStatusEnum {
  PREVIOUS_MONTH_NOT_ENOUGH_COINS = 'PREVIOUS_MONTH_NOT_ENOUGH_COINS',
  MAX_COINS_REDEEMED_IN_MONTH = 'MAX_COINS_REDEEMED_IN_MONTH',
  NEED_MORE_NOVIO_COINS_TO_REDEEM = 'NEED_MORE_NOVIO_COINS_TO_REDEEM',
  ELIGIBLE = 'ELIGIBLE',
  CARD_NOT_ISSUED = 'CARD_NOT_ISSUED',
  MONTHLY_REDEMPTION_AMOUNT_LIMIT_EXCEEDED = 'MONTHLY_REDEMPTION_AMOUNT_LIMIT_EXCEEDED',
}

export const RewardsEligibleStatusDisplayValueMapping: Record<RewardsEligibleStatusEnum, string> = {
  [RewardsEligibleStatusEnum.PREVIOUS_MONTH_NOT_ENOUGH_COINS]: 'Last month inactive',
  [RewardsEligibleStatusEnum.MAX_COINS_REDEEMED_IN_MONTH]: 'Max coins redeemed in the month',
  [RewardsEligibleStatusEnum.NEED_MORE_NOVIO_COINS_TO_REDEEM]: 'Not enough novio coins',
  [RewardsEligibleStatusEnum.ELIGIBLE]: 'Eligible',
  [RewardsEligibleStatusEnum.CARD_NOT_ISSUED]: 'Card not issued',
  [RewardsEligibleStatusEnum.MONTHLY_REDEMPTION_AMOUNT_LIMIT_EXCEEDED]: 'Monthly reward amount limit exceeded',
};

export const RewardsEligibleStatusMessageMapping: Partial<Record<RewardsEligibleStatusEnum, string>> = {
  [RewardsEligibleStatusEnum.MAX_COINS_REDEEMED_IN_MONTH]: 'You have reached your maximum spend limits.',
  [RewardsEligibleStatusEnum.PREVIOUS_MONTH_NOT_ENOUGH_COINS]: 'You have not made enough spends last month',
  [RewardsEligibleStatusEnum.NEED_MORE_NOVIO_COINS_TO_REDEEM]: 'You need more novio coins to redeem this voucher',
  [RewardsEligibleStatusEnum.CARD_NOT_ISSUED]: 'Apply novio co-branded card to redeem your coins, now!',
  [RewardsEligibleStatusEnum.MONTHLY_REDEMPTION_AMOUNT_LIMIT_EXCEEDED]:
    'You’ve reached the monthly voucher limit for {{brandName}}',
};

export const RewardsEligibleStatusHeaderBanner: Record<string, string> = {
  [RewardsEligibleStatusEnum.MAX_COINS_REDEEMED_IN_MONTH]:
    'https://cdn.novio.in/banners/earn-novio-coins-1-20250715.png',
  [RewardsEligibleStatusEnum.PREVIOUS_MONTH_NOT_ENOUGH_COINS]:
    'https://cdn.novio.in/banners/earn-novio-coins-1-20250715.png',
  [RewardsEligibleStatusEnum.NEED_MORE_NOVIO_COINS_TO_REDEEM]:
    'https://cdn.novio.in/banners/earn-novio-coins-1-20250715.png',
  [RewardsEligibleStatusEnum.ELIGIBLE]: 'https://cdn.novio.in/banners/earn-novio-coins-1-20250715.png',
};

export enum RewardsSourceEnum {
  SBM = 'SBM',
  UPI = 'UPI',
  DCB = 'DCB',
  IOB = 'IOB',
  FLIGHTS = 'FLIGHTS',
}

export enum VelocityLevelEnum {
  PLATFORM = 'PLATFORM',
  INDIVIDUAL = 'INDIVIDUAL',
}

export enum VelocityTimeframeEnum {
  HOUR = 'HOUR',
  DAY = 'DAY',
  MONTH = 'MONTH',
}

export const VelocityWarningMessage: Record<VelocityLevelEnum, Partial<Record<VelocityTimeframeEnum, string>>> = {
  [VelocityLevelEnum.INDIVIDUAL]: {
    [VelocityTimeframeEnum.DAY]: 'You’ve reached your daily redemption limit. Please come back tomorrow.',
    [VelocityTimeframeEnum.MONTH]: 'You’ve reached your monthly redemption limit. Please try again next month',
    [VelocityTimeframeEnum.HOUR]:
      'You’ve reached the maximum allowed redemptions for this hour. Please try in the next hour.',
  },
  [VelocityLevelEnum.PLATFORM]: {
    [VelocityTimeframeEnum.DAY]: 'We’ve reached today’s redemption limit. Please check back tomorrow.',
    [VelocityTimeframeEnum.HOUR]: 'We’ve reached the maximum redemptions allowed this hour. Please try again shortly.',
  },
};

export enum VelocityReasonEnum {
  INDIVIDUAL_DAY_WISE_VELOCITY_CHECK_FAILED = 'INDIVIDUAL_DAY_WISE_VELOCITY_CHECK_FAILED',
  INDIVIDUAL_HOUR_WISE_VELOCITY_CHECK_FAILED = 'INDIVIDUAL_HOUR_WISE_VELOCITY_CHECK_FAILED',
  PLATFORM_DAY_WISE_VELOCITY_CHECK_FAILED = 'PLATFORM_DAY_WISE_VELOCITY_CHECK_FAILED',
  PLATFORM_DAY_HOUR_VELOCITY_CHECK_FAILED = 'PLATFORM_DAY_HOUR_VELOCITY_CHECK_FAILED',
  INDIVIDUAL_MONTH_WISE_VELOCITY_CHECK_FAILED = 'INDIVIDUAL_MONTH_WISE_VELOCITY_CHECK_FAILED',
}

export enum RewardsAnalysisReportEnum {
  FAILED_REWARDS_TRANSACTIONS_ALERT = 'FAILED_REWARDS_TRANSACTIONS_ALERT',
  PENDING_REWARDS_STATUS_UPDATE_ALERT = 'PENDING_REWARDS_STATUS_UPDATE_ALERT',
  FAILED_REWARDS_ASSIGNMENT_ALERT = 'FAILED_REWARDS_ASSIGNMENT_ALERT',
  CUSTOMER_WITH_COINS_ON_HOLD_ALERT = 'CUSTOMER_WITH_COINS_ON_HOLD_ALERT',
  PENDING_PAYMENT_STATUS_UPDATE_ALERT = 'PENDING_PAYMENT_STATUS_UPDATE_ALERT',
}
