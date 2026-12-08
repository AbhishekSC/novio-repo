import { AirpayTransactionStatusEnum } from 'Contracts/enums/Airpay';
import { PaymentTransactionStatusEnum } from 'Contracts/enums/Customer';
import { ValuePackCategoryEnum } from 'Contracts/enums/ValuePack';
import { ValuePackScreenEnum } from 'Contracts/enums/ValuePack';

export const DefaultValuePackRating = 3.9;
export const DefaultValuePackRatingCount = 2;
export const RecentlyPurchasedValuePackCountDays = 30;

export const ValuePackPriceMapping: { [key: number]: number } = {
  75: 109,
  149: 209,
  150: 199,
  299: 419,
  300: 419,
  599: 849,
  600: 849,
  625: 999,
  1200: 1699,
  1275: 1799,
  2400: 3199,
  2550: 3599,
};

export const DevValuePackMapping: {
  [key: string]: {
    price: number;
    order: number;
    scrollOrder: number;
    isScrollActive: boolean;
    baseRating: number;
    baseRatingCount: number;
    basePurchasedCount: number;
  };
} = {
  ZdELFIgrtb: {
    price: 239,
    order: 2,
    scrollOrder: 9,
    isScrollActive: false,
    baseRating: 4.7,
    baseRatingCount: 34,
    basePurchasedCount: 16,
  },
  iitRy1pp6C: {
    price: 439,
    order: 2,
    scrollOrder: 9,
    isScrollActive: false,
    baseRating: 4.7,
    baseRatingCount: 34,
    basePurchasedCount: 16,
  },
  kTEAHkjjRY: {
    price: 849,
    order: 2,
    scrollOrder: 9,
    isScrollActive: false,
    baseRating: 4.7,
    baseRatingCount: 34,
    basePurchasedCount: 16,
  },
  '0RbcEzdiq6': {
    price: 4599,
    order: 1,
    scrollOrder: 4,
    isScrollActive: true,
    baseRating: 4.9,
    baseRatingCount: 100,
    basePurchasedCount: 17,
  },
  '8VjDFWWvvh': {
    price: 879,
    order: 4,
    scrollOrder: 6,
    isScrollActive: false,
    baseRating: 4.8,
    baseRatingCount: 49,
    basePurchasedCount: 15,
  },
  iwcZYoOeD2: {
    price: 1699,
    order: 4,
    scrollOrder: 6,
    isScrollActive: false,
    baseRating: 4.8,
    baseRatingCount: 49,
    basePurchasedCount: 15,
  },

  gNFR9Pooum: {
    price: 129,
    order: 6,
    scrollOrder: 2,
    isScrollActive: true,
    baseRating: 4.6,
    baseRatingCount: 13,
    basePurchasedCount: 14,
  },
  kGzKYhEE2s: {
    price: 419,
    order: 6,
    scrollOrder: 2,
    isScrollActive: true,
    baseRating: 4.6,
    baseRatingCount: 13,
    basePurchasedCount: 14,
  },

  EZwXA2S1ef: {
    price: 999,
    order: 5,
    scrollOrder: 3,
    isScrollActive: true,
    baseRating: 4.5,
    baseRatingCount: 11,
    basePurchasedCount: 13,
  },
  eQsFnHjIr7: {
    price: 1899,
    order: 5,
    scrollOrder: 3,
    isScrollActive: true,
    baseRating: 4.5,
    baseRatingCount: 11,
    basePurchasedCount: 13,
  },
  J5Q6hZir1L: {
    price: 129,
    order: 8,
    scrollOrder: 5,
    isScrollActive: false,
    baseRating: 4.1,
    baseRatingCount: 4,
    basePurchasedCount: 10,
  },
  a8JI2FIGcS: {
    price: 239,
    order: 8,
    scrollOrder: 5,
    isScrollActive: false,
    baseRating: 4.1,
    baseRatingCount: 4,
    basePurchasedCount: 10,
  },
  uuSMVSnORI: {
    price: 419,
    order: 8,
    scrollOrder: 5,
    isScrollActive: false,
    baseRating: 4.1,
    baseRatingCount: 4,
    basePurchasedCount: 10,
  },

  '7S7ile9xR6': {
    price: 229,
    order: 9,
    scrollOrder: 7,
    isScrollActive: false,
    baseRating: 4.2,
    baseRatingCount: 5,
    basePurchasedCount: 9,
  },
  '70Ax1HQBJ6': {
    price: 439,
    order: 9,
    scrollOrder: 7,
    isScrollActive: false,
    baseRating: 4.2,
    baseRatingCount: 5,
    basePurchasedCount: 9,
  },
  prgKAOVFP8: {
    price: 849,
    order: 9,
    scrollOrder: 7,
    isScrollActive: false,
    baseRating: 4.2,
    baseRatingCount: 5,
    basePurchasedCount: 9,
  },

  s6JTuILv6t: {
    price: 999,
    order: 3,
    scrollOrder: 1,
    isScrollActive: true,
    baseRating: 4.3,
    baseRatingCount: 4,
    basePurchasedCount: 12,
  },
  WkfbKKEdD0: {
    price: 1749,
    order: 3,
    scrollOrder: 1,
    isScrollActive: true,
    baseRating: 4.3,
    baseRatingCount: 4,
    basePurchasedCount: 12,
  },
  FTm0HpxWOJ: {
    price: 3399,
    order: 3,
    scrollOrder: 1,
    isScrollActive: true,
    baseRating: 4.3,
    baseRatingCount: 4,
    basePurchasedCount: 12,
  },

  ri77f7tfvG: {
    price: 449,
    order: 7,
    scrollOrder: 8,
    isScrollActive: false,
    baseRating: 4.4,
    baseRatingCount: 6,
    basePurchasedCount: 8,
  },
  WG710DnCve: {
    price: 879,
    order: 7,
    scrollOrder: 8,
    isScrollActive: false,
    baseRating: 4.4,
    baseRatingCount: 6,
    basePurchasedCount: 8,
  },
  y13IYOwxIF: {
    price: 1699,
    order: 7,
    scrollOrder: 8,
    isScrollActive: false,
    baseRating: 4.4,
    baseRatingCount: 6,
    basePurchasedCount: 8,
  },
};

export const ProdValuePackMapping: {
  [key: string]: {
    price: number;
    order: number;
    scrollOrder: number;
    isScrollActive: boolean;
    baseRating: number;
    baseRatingCount: number;
    basePurchasedCount: number;
  };
} = {
  dPb4fJIScB: {
    price: 239,
    order: 2,
    scrollOrder: 9,
    isScrollActive: false,
    baseRating: 4.7,
    baseRatingCount: 34,
    basePurchasedCount: 16,
  },
  trqgOXE99J: {
    price: 439,
    order: 2,
    scrollOrder: 9,
    isScrollActive: false,
    baseRating: 4.7,
    baseRatingCount: 34,
    basePurchasedCount: 16,
  },
  '4RX4VcQ9Il': {
    price: 849,
    order: 2,
    scrollOrder: 9,
    isScrollActive: false,
    baseRating: 4.7,
    baseRatingCount: 34,
    basePurchasedCount: 16,
  },
  '6JZYE0G4fj': {
    price: 4499,
    order: 1,
    scrollOrder: 4,
    isScrollActive: true,
    baseRating: 4.9,
    baseRatingCount: 100,
    basePurchasedCount: 17,
  },

  '9ejwKpoYDY': {
    price: 449,
    order: 4,
    scrollOrder: 6,
    isScrollActive: false,
    baseRating: 4.8,
    baseRatingCount: 49,
    basePurchasedCount: 15,
  },
  '8F94f9oN3S': {
    price: 879,
    order: 4,
    scrollOrder: 6,
    isScrollActive: false,
    baseRating: 4.8,
    baseRatingCount: 49,
    basePurchasedCount: 15,
  },
  aC1dpWkFDZ: {
    price: 1699,
    order: 4,
    scrollOrder: 6,
    isScrollActive: false,
    baseRating: 4.8,
    baseRatingCount: 49,
    basePurchasedCount: 15,
  },

  lQ9gPZVsW7: {
    price: 129,
    order: 6,
    scrollOrder: 2,
    isScrollActive: true,
    baseRating: 4.6,
    baseRatingCount: 13,
    basePurchasedCount: 14,
  },
  '9ZcYdHFyXJ': {
    price: 239,
    order: 6,
    scrollOrder: 2,
    isScrollActive: true,
    baseRating: 4.6,
    baseRatingCount: 13,
    basePurchasedCount: 14,
  },
  ogcgSct1LO: {
    price: 419,
    order: 6,
    scrollOrder: 2,
    isScrollActive: true,
    baseRating: 4.6,
    baseRatingCount: 13,
    basePurchasedCount: 14,
  },

  '0nlpElf1dy': {
    price: 999,
    order: 5,
    scrollOrder: 3,
    isScrollActive: true,
    baseRating: 4.5,
    baseRatingCount: 11,
    basePurchasedCount: 13,
  },
  m7fuIgdR20: {
    price: 1899,
    order: 5,
    scrollOrder: 3,
    isScrollActive: true,
    baseRating: 4.5,
    baseRatingCount: 11,
    basePurchasedCount: 13,
  },
  '9rv9EJd8ws': {
    price: 3599,
    order: 5,
    scrollOrder: 3,
    isScrollActive: true,
    baseRating: 4.5,
    baseRatingCount: 11,
    basePurchasedCount: 13,
  },

  '5cftrX1TPZ': {
    price: 129,
    order: 8,
    scrollOrder: 5,
    isScrollActive: false,
    baseRating: 4.1,
    baseRatingCount: 4,
    basePurchasedCount: 10,
  },
  '9XGr7P5Tdv': {
    price: 239,
    order: 8,
    scrollOrder: 5,
    isScrollActive: false,
    baseRating: 4.1,
    baseRatingCount: 4,
    basePurchasedCount: 10,
  },
  LzBZIBm6M1: {
    price: 419,
    order: 8,
    scrollOrder: 5,
    isScrollActive: false,
    baseRating: 4.1,
    baseRatingCount: 4,
    basePurchasedCount: 10,
  },

  CWGtnNvGlc: {
    price: 239,
    order: 9,
    scrollOrder: 7,
    isScrollActive: false,
    baseRating: 4.2,
    baseRatingCount: 5,
    basePurchasedCount: 9,
  },
  Ap4AuKg85a: {
    price: 439,
    order: 9,
    scrollOrder: 7,
    isScrollActive: false,
    baseRating: 4.2,
    baseRatingCount: 5,
    basePurchasedCount: 9,
  },
  xsFYb1HEg1: {
    price: 849,
    order: 9,
    scrollOrder: 7,
    isScrollActive: false,
    baseRating: 4.2,
    baseRatingCount: 5,
    basePurchasedCount: 9,
  },

  rCcncUsplM: {
    price: 999,
    order: 3,
    scrollOrder: 1,
    isScrollActive: true,
    baseRating: 4.3,
    baseRatingCount: 4,
    basePurchasedCount: 12,
  },
  dAN2FmSQJQ: {
    price: 1749,
    order: 3,
    scrollOrder: 1,
    isScrollActive: true,
    baseRating: 4.3,
    baseRatingCount: 4,
    basePurchasedCount: 12,
  },
  WzUcgJehF0: {
    price: 3399,
    order: 3,
    scrollOrder: 1,
    isScrollActive: true,
    baseRating: 4.3,
    baseRatingCount: 4,
    basePurchasedCount: 12,
  },

  '7J0kRrpHuw': {
    price: 449,
    order: 7,
    scrollOrder: 8,
    isScrollActive: false,
    baseRating: 4.4,
    baseRatingCount: 6,
    basePurchasedCount: 8,
  },
  TPDtuz4gxL: {
    price: 879,
    order: 7,
    scrollOrder: 8,
    isScrollActive: false,
    baseRating: 4.4,
    baseRatingCount: 6,
    basePurchasedCount: 8,
  },
  Enq40RKVZF: {
    price: 1699,
    order: 7,
    scrollOrder: 8,
    isScrollActive: false,
    baseRating: 4.4,
    baseRatingCount: 6,
    basePurchasedCount: 8,
  },
};

export const ValuePackStatusScreenMapping: Partial<Record<PaymentTransactionStatusEnum, ValuePackScreenEnum>> = {
  [PaymentTransactionStatusEnum.SUCCESS]: ValuePackScreenEnum.VALUE_PACK_PAYMENT_SUCCESS_SCREEN,
  [PaymentTransactionStatusEnum.TRANSACTION_IN_PROCESS]: ValuePackScreenEnum.VALUE_PACK_PAYMENT_PROCESSING_SCREEN,
  [PaymentTransactionStatusEnum.PENDING]: ValuePackScreenEnum.VALUE_PACK_PAYMENT_PROCESSING_SCREEN,
  [PaymentTransactionStatusEnum.CANCELLED]: ValuePackScreenEnum.VALUE_PACK_UNABLE_TO_FETCH_PAYMENT_DETAILS_SCREEN,
  [PaymentTransactionStatusEnum.FAILED]: ValuePackScreenEnum.VALUE_PACK_PAYMENT_FAILED_SCREEN,
};

export const AirpayProductTransactionStatusMapping: Record<AirpayTransactionStatusEnum, PaymentTransactionStatusEnum> =
  {
    [AirpayTransactionStatusEnum.Success]: PaymentTransactionStatusEnum.SUCCESS,
    [AirpayTransactionStatusEnum['Transaction in Process']]: PaymentTransactionStatusEnum.TRANSACTION_IN_PROCESS,
    [AirpayTransactionStatusEnum.Failed]: PaymentTransactionStatusEnum.FAILED,
    [AirpayTransactionStatusEnum.Dropped]: PaymentTransactionStatusEnum.DROPPED,
    [AirpayTransactionStatusEnum.Cancel]: PaymentTransactionStatusEnum.CANCEL,
    [AirpayTransactionStatusEnum.Cancel2]: PaymentTransactionStatusEnum.CANCEL,
    [AirpayTransactionStatusEnum.Incomplete]: PaymentTransactionStatusEnum.INCOMPLETE,
    [AirpayTransactionStatusEnum.Bounced]: PaymentTransactionStatusEnum.BOUNCED,
    [AirpayTransactionStatusEnum['No Records']]: PaymentTransactionStatusEnum.NO_RECORDS,
  };

export const ValuePackCategoryImageMap: Record<ValuePackCategoryEnum, string> = {
  [ValuePackCategoryEnum.SHOPPING]: 'https://cdn.novio.in/static/value-packs/icons/shopping.png',
  [ValuePackCategoryEnum.ENTERTAINMENT]: 'https://cdn.novio.in/static/value-packs/icons/entertainment.png',
  [ValuePackCategoryEnum.TRAVEL]: 'https://cdn.novio.in/static/value-packs/icons/travel.png',
  [ValuePackCategoryEnum.FASHION]: 'https://cdn.novio.in/static/value-packs/icons/fashion.png',
  [ValuePackCategoryEnum.FOOD_AND_GROCERY]: 'https://cdn.novio.in/static/value-packs/icons/food-and-grocery.png',
  [ValuePackCategoryEnum.FOOD]: 'https://cdn.novio.in/static/value-packs/icons/food-and-grocery.png',
  [ValuePackCategoryEnum.NOVIO_SELECT]: 'https://cdn.novio.in/static/value-packs/icons/novio-select.png',
  [ValuePackCategoryEnum.DAILY_DELIGHTS]: 'https://cdn.novio.in/static/value-packs/icons/daily-delights.png',
  [ValuePackCategoryEnum.SEASONS_BEST]: 'https://cdn.novio.in/static/value-packs/icons/seasons-best.png',
  [ValuePackCategoryEnum.CROWD_PULLERS]: 'https://cdn.novio.in/static/value-packs/icons/crowd-pullers.png',
  [ValuePackCategoryEnum.AIRPORT_OUTLETS]: '',
  [ValuePackCategoryEnum.JOINING_BENEFIT]: '',
};

export const ValuePackOfferBucketImageMap: Record<ValuePackCategoryEnum, string> = {
  [ValuePackCategoryEnum.SHOPPING]: 'https://cdn.novio.in/banners/shopping-20240523.png',
  [ValuePackCategoryEnum.ENTERTAINMENT]: 'https://cdn.novio.in/banners/entertainment-20240523.png',
  [ValuePackCategoryEnum.TRAVEL]: 'https://cdn.novio.in/banners/travel-20240523.png',
  [ValuePackCategoryEnum.FASHION]: 'https://cdn.novio.in/banners/fashion-20240523.png',
  [ValuePackCategoryEnum.FOOD_AND_GROCERY]: 'https://cdn.novio.in/banners/food-20240523.png',
  [ValuePackCategoryEnum.FOOD]: 'https://cdn.novio.in/banners/food-20240523.png',
  [ValuePackCategoryEnum.NOVIO_SELECT]: 'https://cdn.novio.in/static/value-packs/banners/novio-select-20240911.png',
  [ValuePackCategoryEnum.DAILY_DELIGHTS]: 'https://cdn.novio.in/static/value-packs/banners/daily-delights-20240911.png',
  [ValuePackCategoryEnum.SEASONS_BEST]: 'https://cdn.novio.in/static/value-packs/banners/seasons-best-20240911.png',
  [ValuePackCategoryEnum.CROWD_PULLERS]: 'https://cdn.novio.in/static/value-packs/banners/crowd-pullers-20240911.png',
  [ValuePackCategoryEnum.AIRPORT_OUTLETS]: '',
  [ValuePackCategoryEnum.JOINING_BENEFIT]: '',
};

export const ValuePackCategoryMap: Record<
  ValuePackCategoryEnum,
  {
    name: string;
    code: string;
    image: string;
    bucketImage: string;
    isActive: boolean;
    tag?: string;
  }
> = {
  [ValuePackCategoryEnum.SHOPPING]: {
    name: 'Shopping',
    code: 'SHOPPING',
    image: 'https://cdn.novio.in/static/value-packs/icons/shopping.png',
    bucketImage: 'https://cdn.novio.in/banners/shopping-20240523.png',
    isActive: true,
  },
  [ValuePackCategoryEnum.ENTERTAINMENT]: {
    name: 'Entertainment',
    code: 'ENTERTAINMENT',
    image: 'https://cdn.novio.in/static/value-packs/icons/entertainment.png',
    bucketImage: 'https://cdn.novio.in/banners/entertainment-20240523.png',
    isActive: true,
  },
  [ValuePackCategoryEnum.TRAVEL]: {
    name: 'Travel',
    code: 'TRAVEL',
    image: 'https://cdn.novio.in/static/value-packs/icons/travel.png',
    bucketImage: 'https://cdn.novio.in/banners/travel-20240523.png',
    isActive: true,
  },
  [ValuePackCategoryEnum.FASHION]: {
    name: 'Fashion',
    code: 'FASHION',
    image: 'https://cdn.novio.in/static/value-packs/icons/fashion.png',
    bucketImage: 'https://cdn.novio.in/banners/fashion-20240523.png',
    isActive: true,
  },
  [ValuePackCategoryEnum.FOOD_AND_GROCERY]: {
    name: 'Food And Grocery',
    code: 'FOOD_AND_GROCERY',
    image: 'https://cdn.novio.in/static/value-packs/icons/food-and-grocery.png',
    bucketImage: 'https://cdn.novio.in/banners/food-20240523.png',
    isActive: true,
  },
  [ValuePackCategoryEnum.FOOD]: {
    name: 'Food',
    code: 'FOOD',
    image: 'https://cdn.novio.in/static/value-packs/icons/food-and-grocery.png',
    bucketImage: 'https://cdn.novio.in/banners/food-20240523.png',
    isActive: true,
  },
  [ValuePackCategoryEnum.NOVIO_SELECT]: {
    name: 'Novio Select',
    code: 'NOVIO_SELECT',
    image: 'https://cdn.novio.in/static/value-packs/icons/novio-select.png',
    bucketImage: 'https://cdn.novio.in/static/value-packs/banners/novio-select-20240911.png',
    isActive: false,
  },
  [ValuePackCategoryEnum.DAILY_DELIGHTS]: {
    name: 'Daily Delights',
    code: 'DAILY_DELIGHTS',
    image: 'https://cdn.novio.in/static/value-packs/icons/daily-delights.png',
    bucketImage: 'https://cdn.novio.in/static/value-packs/banners/daily-delights-20240911.png',
    isActive: false,
  },
  [ValuePackCategoryEnum.SEASONS_BEST]: {
    name: "Season's Best",
    code: 'SEASONS_BEST',
    image: 'https://cdn.novio.in/static/value-packs/icons/seasons-best.png',
    bucketImage: 'https://cdn.novio.in/static/value-packs/banners/seasons-best-20240911.png',
    isActive: false,
  },
  [ValuePackCategoryEnum.CROWD_PULLERS]: {
    name: 'Crowd Pullers',
    code: 'CROWD_PULLERS',
    image: 'https://cdn.novio.in/static/value-packs/icons/crowd-pullers.png',
    bucketImage: 'https://cdn.novio.in/static/value-packs/banners/crowd-pullers-20240911.png',
    isActive: false,
  },
  [ValuePackCategoryEnum.AIRPORT_OUTLETS]: {
    name: 'Airport Outlets',
    code: 'AIRPORT_OUTLETS',
    image: '',
    bucketImage: '',
    isActive: false,
  },
  [ValuePackCategoryEnum.JOINING_BENEFIT]: {
    name: 'Joining Benefit',
    code: 'JOINING_BENEFIT',
    image: '',
    bucketImage: '',
    isActive: false,
  },
};

export const MAX_THRIWE_RETRY_COUNT = 5;
