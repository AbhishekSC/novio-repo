import {
  ApplicableEntityEnum,
  CampaignCoinScenarioEnum,
  CampaignUserTypeEnum,
  CampaignEarnTypeEnum,
  CampaignOfferTypeEnum,
  CampaignBurnTypeEnum,
  CampaignDiscountKeyEnum,
  CampaignDiscountTypeEnum,
} from '#contracts/enums/on_arrival';

// Faithful port of customer-api's contracts/constants/OnArrival.ts
// TRAVEL_PROMO_COINS_SOURCE — needed here so getCoinRedemptionDetails can
// apply the same travel-coins-first bucket priority OnArrival's local
// getCoinBucketsForRedemption() used, once that balance data is migrated.
export const TRAVEL_PROMO_COINS_SOURCE = 'Travel Promo Coins';

export const CAMPAIGN_CONSTANTS = {
  [CampaignCoinScenarioEnum.COINS]: {
    [CampaignUserTypeEnum.FIRST_TIME]: {
      campaignName: 'Coins Available – First Time User',
      earn: {
        type: CampaignEarnTypeEnum.COINS,
        offerType: CampaignOfferTypeEnum.STANDARD,
        percentage: 25,
        displayMessage: '25% coins back',
      },
      discounts: {
        [CampaignDiscountKeyEnum.WELCOME]: {
          type: CampaignDiscountTypeEnum.PERCENTAGE_DISCOUNT,
          offerType: CampaignOfferTypeEnum.STANDARD,
          percentage: 5,
          maxAmountPerBooking: 1000,
          displayMessage: '5% Welcome discount',
          subDisplayMessage: 'First TIME offer',
          applicableEntity: [ApplicableEntityEnum.FLIGHT],
        },
      },
      burn: {
        type: CampaignBurnTypeEnum.PERCENTAGE_DISCOUNT,
        offerType: CampaignOfferTypeEnum.REGULAR,
        displayMessage: '5% Welcome discount',
        subDisplayMessage: 'First TIME offer',
        maxBurnPercentage: 5, // Up to 5% of ticket cost
      },
    },

    [CampaignUserTypeEnum.RETURNING]: {
      campaignName: 'Coins Available – Returning User',
      earn: {
        type: CampaignEarnTypeEnum.COINS,
        offerType: CampaignOfferTypeEnum.STANDARD,
        percentage: 25,
        displayMessage: '25% coins back',
      },
      discounts: {},
      burn: {
        type: CampaignBurnTypeEnum.PERCENTAGE_DISCOUNT,
        offerType: CampaignOfferTypeEnum.REGULAR,
        displayMessage: '5% Welcome discount',
        subDisplayMessage: 'Regular offer',
        maxBurnPercentage: 5, // Up to 5% of ticket cost
      },
    },
  },

  [CampaignCoinScenarioEnum.NO_COINS]: {
    [CampaignUserTypeEnum.FIRST_TIME]: {
      campaignName: 'No Coins – First Time User',
      earn: {
        type: CampaignEarnTypeEnum.COINS,
        offerType: CampaignOfferTypeEnum.STANDARD,
        percentage: 10,
        displayMessage: '10% coins back',
      },
      discounts: {
        [CampaignDiscountKeyEnum.WELCOME]: {
          type: CampaignDiscountTypeEnum.PERCENTAGE_DISCOUNT,
          offerType: CampaignOfferTypeEnum.STANDARD,
          percentage: 5,
          maxAmountPerBooking: 1000,
          displayMessage: '5% Welcome discount',
          subDisplayMessage: 'First TIME offer',
          applicableEntity: [ApplicableEntityEnum.FLIGHT],
        },
      },
      burn: {},
    },

    [CampaignUserTypeEnum.RETURNING]: {
      campaignName: 'No Coins – Returning User',
      earn: {
        type: CampaignEarnTypeEnum.COINS,
        offerType: CampaignOfferTypeEnum.STANDARD,
        percentage: 10,
        displayMessage: '10% coins back',
      },
      discounts: {
        [CampaignDiscountKeyEnum.INSTANT]: {
          type: CampaignDiscountTypeEnum.PERCENTAGE_DISCOUNT,
          offerType: CampaignOfferTypeEnum.REGULAR,
          percentage: 2,
          displayMessage: '2% Flat discount',
          subDisplayMessage: 'Regular offer',
          applicableEntity: [ApplicableEntityEnum.FLIGHT],
        },
      },
      burn: {},
    },
  },
} as const;

export const COINS_CONVERSION_RATE_PER_INR = 0.2; // Conversion direction: coins → INR. Each coin is worth 0.20 INR (i.e., 5 coins = 1 INR).
export const MAX_BURN_PERCENTAGE_PER_BOOKING = 5; // Can burn up to 5% of booking amount
export const MIN_COINS_THRESHOLD = 5; // Minimum coins required for coin scenario (1 INR = 5 Novio coins)

export const WEBHOOK_MAX_RETRIES = 5;
export const WEBHOOK_RETRY_DELAY_MS = 60000; // 1 minute delay between retries — matches customer-api's original queues

export const TRAVEL_PROMO_COINS_AMOUNT = 2500;
export const TRAVEL_PROMO_COINS_VALIDITY_DAYS = 30;
