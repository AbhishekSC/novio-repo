import { LenderEnum } from 'Contracts/enums/Lender';
import { LenderApiVersionEnum } from 'Contracts/enums/LenderApiVersionEnum';
import { CreditCardSubProductEnum } from 'Contracts/enums/ProductEnum';

export type CreditCardMasterType = {
  id: string;
  lenderId: LenderEnum;
  lenderProductId: string;
  name: string;
  category: string;
  cardRank: number;
  lenderRank: number;
  categoryRank: number;
  headline: string;
  feature1: string;
  feature2: string;
  feature3: string;
  detailedHeadline: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  welcomeBenefit: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  featureAndBenefit: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  specialBenefit: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  uses: any;
  renewalFee: string;
  joiningFee: string;
  disclaimer: string;
  rating: number;
  offer: string;
  tooltipInfo: string;
  image: string;
  isActive: boolean;
  video: string;
  subProductId: CreditCardSubProductEnum;
  partnerVideo: string;
  isVisibleInLibrary: boolean;
  shortName: string;
  label: string;
  eligibleForConsumerJourney: boolean;
  eligibleForUtmJourney: boolean;
  eligibility: CreditCardMasterEligibility;
  process: { points: string[] };
  offerImage: string;
  offerTextTwo: string;
  productCode: string;
  surrogate: string;
  lenderApiVersion: LenderApiVersionEnum;
  novioTag?: string | null;
  appliedCount: number;
};

export type CreditCardMasterEligibility = {
  points: {
    heading: string;
    points: {
      subHeading: string;
      content: string[];
    }[];
  }[];
};

export type RblNovioMarkCardIssuedRequestPayloadType = {
  mobile: number;
  status: string;
};

export type HandleUnregisteredCustomerCleverTapEventType = {
  mobile: number;
};

export type NotRecommendedListType = {
  [key in LenderEnum]: {
    reason: string;
    cards: {
      creditCardMasterId: string;
      reason: string;
      key?: string;
    }[];
  };
};
