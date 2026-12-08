import { AnalyticsToolsEnum, ComponentActionType } from 'Contracts/enums/ScreenView';
import { LenderEnum } from 'Contracts/enums/Lender';
import {
  HomePageApplicationTypeEnum,
  NovioCardBenefitBottomSheetSubTypeEnum,
  NovioCardBenefitKeyEnum,
} from 'Contracts/enums/NovioCards';
import { BulletsType, HeaderType, SecondaryActionType } from 'Contracts/enums/EventActionMappingEnum';
import { CustomerNovioCardStatus } from 'Contracts/enums/CustomerJourneyExperience';
import { DateTime } from 'luxon';
import type { NonCardedCustomerCtaActionType } from 'App/Services/NonCardedCustomerCtaService';

export type NovioCardBenefitBottomSheetHeaderType = {
  title: string;
  description?: string;
};

export type NovioCardLoungeBottomSheetItemType = {
  icon: string;
  title: string;
  description: string;
};

export type NovioCardBenefitTextStyleType = {
  color: string;
  font_size: number;
  font_weight: string;
};

export type NovioCardBenefitStyledTextType = {
  text: string;
  style: NovioCardBenefitTextStyleType;
};

export type NovioCardInstantSavingsBrandOfferType = {
  brand: string;
  benefit: {
    items: NovioCardBenefitStyledTextType[];
  };
};

export type NovioCardInstantSavingsVoucherOfferType = {
  title: string;
  subTitle: string;
  savings: string;
  image: string;
  termConditions: string;
};

export type NovioCardInstantSavingsWelcomeBenefitCardType = {
  image: string;
  title: string;
  subTitle: string;
  savings: string;
  termConditions: string;
  items: NovioCardInstantSavingsBrandOfferType[];
};

export type NovioCardInstantSavingsRewardsVoucherSectionType = {
  subType: NovioCardBenefitBottomSheetSubTypeEnum.REWARDS_VOUCHER_OFFERS;
  data: NovioCardInstantSavingsVoucherOfferType[];
};

export type NovioCardInstantSavingsWelcomeBenefitsSectionType = {
  subType: NovioCardBenefitBottomSheetSubTypeEnum.WELCOME_BENEFITS;
  data: NovioCardInstantSavingsWelcomeBenefitCardType[];
};

export type NovioCardInstantSavingsBottomSheetItemType =
  | NovioCardInstantSavingsRewardsVoucherSectionType
  | NovioCardInstantSavingsWelcomeBenefitsSectionType;

export type NovioCardInstantSavingsBottomSheetContentType = {
  header: NovioCardBenefitBottomSheetHeaderType;
  items: NovioCardInstantSavingsBottomSheetItemType[];
};

export type NovioCardFreeFuelBottomSheetContentType = {
  header: NovioCardBenefitBottomSheetHeaderType;
  items: string[];
};

export type NovioCardLoungeBottomSheetContentType = {
  header: NovioCardBenefitBottomSheetHeaderType;
  items: NovioCardLoungeBottomSheetItemType[];
};

export type NovioCardBenefitBottomSheetContentType = {
  header?: NovioCardBenefitBottomSheetHeaderType;
  items?: (
    | NovioCardLoungeBottomSheetItemType
    | string
    | NovioCardInstantSavingsBottomSheetItemType
    | Record<string, unknown>
  )[];
  sections?: Record<string, unknown>[];
};

export type NovioCardBenefitEventType = {
  eventName: string;
  analyticsTools: AnalyticsToolsEnum[];
  eventProperties: Record<string, unknown>;
};

export type NovioCardBenefitType = {
  key: NovioCardBenefitKeyEnum;
  title: string;
  subTitle?: string | null;
  icon: string;
  bottomSheetContent?: NovioCardBenefitBottomSheetContentType;
  event: NovioCardBenefitEventType;
};

export type NovioCardInstantSavingsBenefitType = Omit<NovioCardBenefitType, 'key' | 'bottomSheetContent'> & {
  key: NovioCardBenefitKeyEnum.INSTANT_SAVINGS;
  bottomSheetContent: NovioCardInstantSavingsBottomSheetContentType;
};

export type NovioCardBenefitsType = {
  data: NovioCardBenefitType[];
};

export type NovioCardCatalogCtaType = {
  label: string;
  visible: boolean;
  enabled: boolean;
  message?: string;
  tag?: string | null;
  action: ComponentActionType;
};

export type NovioCardCarouselItemType = {
  cardVariant: string;
  lender: LenderEnum;
  title: string;
  subTitle: string;
  cardImage: string;
  bankLogo: string;
  fdAmount: number | null;
  isSecured: boolean;
  benefits: NovioCardBenefitsType;
  order: number;
  cta?: NovioCardCatalogCtaType;
};

export type LenderApplication = {
  lenderGroup: LenderEnum;
  status: CustomerNovioCardStatus;
  isWorkInProgress: boolean;
  activeCardVariant: string | null;
  isPostFixedDeposit: boolean;
  isFixedDepositRefunded: boolean;
  isCardClosed: boolean;
  isLeadExpired: boolean;
  isYesBankApproved: boolean;
  terminalStatusDate: DateTime | null;
};

export type UserApplication = {
  lenderApplications: ReadonlyMap<LenderEnum, LenderApplication>;
  postFdLender: LenderEnum | null;
  isEligibleForYesNovio: boolean;
  defaultApplyAction: NonCardedCustomerCtaActionType | null;
  hasWorkInProgressApplication: boolean;
  continueActionsByLender: ReadonlyMap<LenderEnum, NonCardedCustomerCtaActionType>;
};

export type HomePageApplicationActionType = {
  title?: string;
  screen?: string;
  target?: string;
  targetUrl?: string;
};

export type HomePageNovioApplicationType = {
  lender: LenderEnum;
  applicationType: HomePageApplicationTypeEnum;
  isPostFixedDeposit: boolean;
  isFixedDepositRefunded: boolean;
};

export type HomePageApplicationItemType = {
  lender: LenderEnum;
  applicationType: HomePageApplicationTypeEnum;
  order: number;
  heading?: string;
  icon?: string;
  header: HeaderType;
  subHeader: HeaderType;
  bullets?: BulletsType;
  infoText?: string;
  step?: number;
  timer?: string;
  action?: HomePageApplicationActionType;
  secondaryAction?: SecondaryActionType | null;
};

export type HomePageJourneyHeaderContentType = {
  title: string;
  heading: string;
  subHeading: string;
  order: number;
};
