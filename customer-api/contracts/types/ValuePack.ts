import { ValuePackScreenEnum } from 'Contracts/enums/ValuePack';
import { PaymentTransactionStatusEnum } from 'Contracts/enums/Customer';
import { InitiateAirpayTransactionResponseType } from './Airpay';
import { CustomerScreenEnum } from 'Contracts/enums/Customer';
import { BannerResponseType } from 'App/Services/OfferBannerService';
import { InitiatePayUTransactionResponseType } from './PayU';

export type ValuePackType = {
  id: string;
  name: string;
  displayName: string;
  thriweName: string;
  category: string;
  tag: string;
  benefitWorth: number;
  buyForAmount: number;
  order: number;
  scrollOrder: number;
  isScrollActive: boolean;
  discountPercentage: number;
  header: string;
  groupId: string;
  variant: number;
  validityType: string;
  benefitWorthCurrency: string;
  valuePackOffers: ValuePackOfferType[];
  action: { screen: ValuePackScreenEnum | null; valuePackDashboardUrl: string | null; showPurchaseButton: boolean };
  displayImageWeb: string;
  novioGuarantee: ValuePackNovioGuaranteeType;
  rating?: number;
};

export type ValuePackGroupListApiResponse = {
  offerBucketName: string;
  offerBucketImage: string;
  valuePackGroups: ValuePackGroupListType[];
  categoryFilterImage: string;
};

export type ValuePackGroupListType = {
  id: string;
  name: string;
  displayName: string;
  category: string;
  tag: string;
  benefitWorth: number;
  buyForAmount: number;
  order: number;
  scrollOrder: number;
  discountPercentage: number;
  header: string;
  groupId: string;
  benefitWorthCurrency: string;
  valuePackOffers: ValuePackOfferType[];
  action: { screen: ValuePackScreenEnum | null; valuePackDashboardUrl: string | null; showPurchaseButton: boolean };
  displayImageWeb: string;
  novioGuarantee: ValuePackNovioGuaranteeType;
};

export type ValuePackGroupType = {
  name: string;
  displayName: string;
  category: string;
  tag: string;
  header: string;
  benefitWorthCurrency: string;
  action: { screen: ValuePackScreenEnum | null; valuePackDashboardUrl: string | null; showPurchaseButton: boolean };
  displayImageWeb: string;
  novioGuarantee: ValuePackNovioGuaranteeType;
  groupId: string;
  valuePacks: {
    id: string;
    benefitWorth: number;
    buyForAmount: number;
    discountPercentage: number;
    variant: number;
    validityType: string;
    valuePackOffers: ValuePackOfferType[];
    isPurchased: boolean;
  }[];
  customerRatings?: {
    rating: number;
    count: number;
  };
  purchasedCount: number;
};

export type ValuePackOfferType = {
  name: string;
  logo: string;
  offerText: string;
  benefitOffered: string;
  offerWorth: number;
  brand: string;
  termsAndConditions: string;
  redemptionProcess: string;
};

export type ValuePackHeaderType = {
  image: string;
  subsections: ValuePackHeaderSubsectionType;
  filters: ValuePackFilterType;
};

export type ValuePackHeaderSubsectionType = {
  code: string;
  canDisplay: boolean;
  align: string;
  heading: string;
  logo: string;
  action: {
    screen: CustomerScreenEnum;
  };
  meta: {
    showRedDot?: boolean;
  };
}[];

export type ValuePackGroupListTypeV2 = ValuePackGroupListType & {
  customerRatings: {
    rating: number;
    count: number;
  };
  priceId?: string;
};

export type ValuePackListApiResponse = {
  header: ValuePackHeaderType;
  valuePackList: {
    canDisplay: boolean;
    heading?: string;
    data: ValuePackGroupListTypeV2[];
  };
  valuePackScrollList: {
    canDisplay: boolean;
    heading?: string;
    data: ValuePackGroupListTypeV2[];
  };
  filters?: ValuePackFilterType;
  promotionalBanners?: {
    canDisplay: boolean;
    heading?: string;
    background?: string;
    bannerPosition?: number;
    data?: BannerResponseType[];
  };
};

export type ValuePackFilterType = {
  canDisplayFilters: boolean;
  canDisplayImageFilters: boolean;
  imageFiltersHeading?: string;
  imageFiltersPosition?: number;
  data?: {
    category: string;
    image: string;
    tag?: string;
  }[];
};

export type ValuePackPurchaseStatusApiResponseType = {
  valuePackId: string | null;
  status: PaymentTransactionStatusEnum;
  amount: number;
  valuePackDashboardUrl: string | null;
  transactionId: string;
  screen: ValuePackScreenEnum;
  novioGuarantee: ValuePackNovioGuaranteeType | null;
};

export type ValuePackPurchaseResponseType = {
  valuePackId: string;
  initiateTransaction: boolean;
  initiateTransactionData: InitiateAirpayTransactionResponseType | InitiatePayUTransactionResponseType | null;
  valuePackDashboardUrl: string | null;
  action: { screen: ValuePackScreenEnum | null };
};

export type PurchasedValuePackApiResponseType = {
  allVouchers: ValuePackType[];
  active: ValuePackType[];
  expired: ValuePackType[];
};

export type ValuePackNovioGuaranteeType = {
  header: {
    title: string;
    icon: string;
  };
  items: Array<{
    title: string;
    subTitle: string;
    icon: string;
  }>;
};

export type ThriweStatusResponseDataType = {
  status: PaymentTransactionStatusEnum;
  dashboardUrl?: string;
  waitTime?: number;
};
