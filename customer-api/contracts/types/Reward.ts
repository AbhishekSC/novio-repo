import { ValuePackScreenEnum } from 'Contracts/enums/ValuePack';
import { ValuePackOfferType, ValuePackNovioGuaranteeType } from './ValuePack';
import { RewardsCategoryFilterEnum } from 'Contracts/enums/Rewards';

export type RewardType = {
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

export type RewardsCategoryFilterType = {
  name: string;
  value: RewardsCategoryFilterEnum;
}[];
