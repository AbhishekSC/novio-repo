// Mirrors customer-api's contracts/enums/Vouchers.ts exactly.

export enum VoucherPartnerEnum {
  EDENRED = 'EDENRED',
  QWIKCILVER = 'QWIKCILVER',
  HUBBLE = 'HUBBLE',
}

export enum VoucherCategoryEnum {
  SHOPPING = 'SHOPPING',
  ENTERTAINMENT = 'ENTERTAINMENT',
  GROCERY = 'GROCERY',
  FOOD = 'FOOD',
  TRAVEL = 'TRAVEL',
  MOVIE = 'MOVIE',
  ONLINE_FOOD_BEVERAGE = 'Online F&B',
  GROCERY_DEPT_STORES = 'Grocery Dept. Stores',
}

export enum RewardsAssignmentStatusEnum {
  IN_PROGRESS = 'IN_PROGRESS',
  FAILED = 'FAILED',
  VOUCHER_ASSIGNED = 'VOUCHER_ASSIGNED',
  REFUND_INITIATED = 'REFUND_INITIATED',
  REFUND_SUCCESS = 'REFUND_SUCCESS',
}

export enum RewardsStatusEnum {
  ASSIGNMENT_IN_PROGRESS = 'ASSIGNMENT_IN_PROGRESS',
  FAILED = 'FAILED',
  ASSIGNED = 'ASSIGNED',
  REFUND_INITIATED = 'REFUND_INITIATED',
  REFUND_SUCCESS = 'REFUND_SUCCESS',
}

export enum EdenRedStepEnum {
  AUTHENTICATION = 'AUTHENTICATION',
  MULTI_VOUCHER = 'MULTI_VOUCHER',
}

export enum QwikCilverStepEnum {
  GENERATE_AUTH_CODE = 'GENERATE_AUTH_CODE',
  GENERATE_BEARER_TOKEN = 'GENERATE_BEARER_TOKEN',
  CREATE_ORDER = 'CREATE_ORDER',
  ORDER_STATUS = 'ORDER_STATUS',
  ACTIVATED_CARDS = 'ACTIVATED_CARDS',
}

export enum HubbleStepEnum {
  LOGIN = 'HUBBLE_LOGIN',
  CREATE_ORDER = 'HUBBLE_CREATE_ORDER',
  ORDER_STATUS = 'HUBBLE_ORDER_STATUS',
  GET_ORDER_BY_REFERENCE = 'HUBBLE_GET_ORDER_BY_REFERENCE',
}

export enum QwikCilverDeliveryMode {
  API = 'API',
  ANY = 'ANY',
}

export enum QwikCilverResponseStatusEnum {
  COMPLETE = 'COMPLETE',
  PROCESSING = 'PROCESSING',
  FAILED = 'FAILED',
}

// Faithful port of the catalog-listing category filter from customer-api's
// contracts/enums/Rewards.ts (RewardsCategoryFilterEnum) — used only by the
// voucher catalog listing query.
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

export enum RewardSortOrderEnum {
  DESC = 'desc',
  ASC = 'asc',
}

export enum RewardsTransactionHistoryStatusFilterEnum {
  SUCCESS = 'SUCCESS',
  FAILED = 'FAILED',
  IN_PROGRESS = 'IN_PROGRESS',
  REFUND = 'REFUND',
  CREDIT = 'CREDIT',
  EXPIRED = 'EXPIRED',
}
