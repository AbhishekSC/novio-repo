// Faithful port of the relevant slice of customer-api's contracts/enums/Rewards.ts.
export enum RewardsEligibleStatusEnum {
  PREVIOUS_MONTH_NOT_ENOUGH_COINS = 'PREVIOUS_MONTH_NOT_ENOUGH_COINS',
  MAX_COINS_REDEEMED_IN_MONTH = 'MAX_COINS_REDEEMED_IN_MONTH',
  NEED_MORE_NOVIO_COINS_TO_REDEEM = 'NEED_MORE_NOVIO_COINS_TO_REDEEM',
  ELIGIBLE = 'ELIGIBLE',
  CARD_NOT_ISSUED = 'CARD_NOT_ISSUED',
  MONTHLY_REDEMPTION_AMOUNT_LIMIT_EXCEEDED = 'MONTHLY_REDEMPTION_AMOUNT_LIMIT_EXCEEDED',
}

export const RewardsEligibleStatusMessageMapping: Partial<Record<RewardsEligibleStatusEnum, string>> = {
  [RewardsEligibleStatusEnum.MAX_COINS_REDEEMED_IN_MONTH]: 'You have reached your maximum spend limits.',
  [RewardsEligibleStatusEnum.PREVIOUS_MONTH_NOT_ENOUGH_COINS]: 'You have not made enough spends last month',
  [RewardsEligibleStatusEnum.NEED_MORE_NOVIO_COINS_TO_REDEEM]: 'You need more novio coins to redeem this voucher',
  [RewardsEligibleStatusEnum.CARD_NOT_ISSUED]: 'Apply novio co-branded card to redeem your coins, now!',
  [RewardsEligibleStatusEnum.MONTHLY_REDEMPTION_AMOUNT_LIMIT_EXCEEDED]:
    'You’ve reached the monthly voucher limit for {{brandName}}',
};

export const RewardsEligibleStatusDisplayValueMapping: Record<RewardsEligibleStatusEnum, string> = {
  [RewardsEligibleStatusEnum.PREVIOUS_MONTH_NOT_ENOUGH_COINS]: 'Last month inactive',
  [RewardsEligibleStatusEnum.MAX_COINS_REDEEMED_IN_MONTH]: 'Max coins redeemed in the month',
  [RewardsEligibleStatusEnum.NEED_MORE_NOVIO_COINS_TO_REDEEM]: 'Not enough novio coins',
  [RewardsEligibleStatusEnum.ELIGIBLE]: 'Eligible',
  [RewardsEligibleStatusEnum.CARD_NOT_ISSUED]: 'Card not issued',
  [RewardsEligibleStatusEnum.MONTHLY_REDEMPTION_AMOUNT_LIMIT_EXCEEDED]: 'Monthly reward amount limit exceeded',
};

export const RewardsEligibleStatusHeaderBanner: Record<string, string> = {
  [RewardsEligibleStatusEnum.MAX_COINS_REDEEMED_IN_MONTH]: 'https://cdn.novio.in/banners/earn-novio-coins-1-20250715.png',
  [RewardsEligibleStatusEnum.PREVIOUS_MONTH_NOT_ENOUGH_COINS]:
    'https://cdn.novio.in/banners/earn-novio-coins-1-20250715.png',
  [RewardsEligibleStatusEnum.NEED_MORE_NOVIO_COINS_TO_REDEEM]:
    'https://cdn.novio.in/banners/earn-novio-coins-1-20250715.png',
  [RewardsEligibleStatusEnum.ELIGIBLE]: 'https://cdn.novio.in/banners/earn-novio-coins-1-20250715.png',
};

export const MAX_COINS_SPENT_IN_CURRENT_MONTH = 1000000;
export const MIN_REQUIRED_PREVIOUS_MONTH_COINS = 0;

// Faithful port of customer-api's Contracts/enums/Rewards.ts RewardsCategoryFilterEnum.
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

// Faithful port of customer-api's Contracts/constants/Rewards.ts RewardsCategoryFilterMap.
export const RewardsCategoryFilterMap: { name: string; value: RewardsCategoryFilterEnum }[] = [
  { name: 'All', value: RewardsCategoryFilterEnum.ALL },
  { name: 'Shopping', value: RewardsCategoryFilterEnum.SHOPPING },
  { name: 'Eligible as per nCoins', value: RewardsCategoryFilterEnum.ELIGIBLE_AS_PER_NCOINS },
  { name: 'Grocery', value: RewardsCategoryFilterEnum.GROCERY },
  { name: 'Entertainment', value: RewardsCategoryFilterEnum.ENTERTAINMENT },
  { name: 'Food', value: RewardsCategoryFilterEnum.FOOD },
  { name: 'Travel', value: RewardsCategoryFilterEnum.TRAVEL },
  { name: 'Movie', value: RewardsCategoryFilterEnum.MOVIE },
  { name: 'Online Food & Beverage', value: RewardsCategoryFilterEnum.ONLINE_FOOD_BEVERAGE },
  { name: 'Grocery Dept. Stores', value: RewardsCategoryFilterEnum.GROCERY_DEPT_STORES },
];
