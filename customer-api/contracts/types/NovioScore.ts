import {
  NovioScoreDriverEnum,
  NovioScorePlanTypeEnum,
  NovioScorePlanStatusEnum,
  NovioScoreImprovementAreasEnum,
} from 'Contracts/enums/NovioScore';
import {
  AccountDetailResponseType,
  BureauCustomerDataVariationType,
  BureauPrimaryAccountSummaryType,
  BureauReportAccountDetailsType,
  BureauReportCreditEnquiryDetailsType,
  BureauScoreFactorType,
  BureauScoreHistoryType,
  CreditAgeDataType,
} from './Bureau';
import NovioScorePlan from 'App/Models/NovioScorePlan';
import { GenerateNovioScoreStatusEnum } from 'App/Libraries/NovioScore/contracts/enum/core';
import { VoucherPricingTierEnum } from 'App/Services/VoucherPricingService';
import { RewardRefundStatus } from 'Contracts/enums/Vouchers';
import { DateTime } from 'luxon';

export type ProgressDetailType = {
  lastUpdateValue: string | null;
  currentUpdateValue: string | null;
  type: NovioScoreImprovementAreasEnum;
  message: string;
  subHeader: string;
  subHeaderColor: string;
};

export type ScoreHistoryType = {
  isTarget?: boolean;
  isCurrent?: boolean;
  month: number;
  year: number;
  score: number | null;
  order: number;
};

export type ScoreComparisonRemarkDetailsType = {
  message: string;
  color: string;
  backgroundColor: string;
  highlightedWords?: {
    text: string;
    color: string;
  };
};

export type BureauProgressDataType = {
  scoreBasedTitle: ScoreComparisonRemarkDetailsType;
  // heading: string;// let app take care of this
  scoreHistory: ScoreHistoryType[];
  progressData: ProgressDetailType[];
  noProgressDataMessage: string;
};

export type NovioScoreDriversDetailsType = {
  value: string;
  type: NovioScoreDriverEnum;
  remark: string;
};

export type NovioScoreDetails = {
  planExpiryDate?: string | null;
  scoreCardDetails: Record<string, string>;
  scoreProgressDetails: BureauProgressDataType;
};

export type NovioScoreVideoDataType = {
  url: string;
  thumbnail: string;
  status: string;
};

export type PortfolioTrackingBannerCtaType = {
  screen: string | null;
  target?: string;
  targetUrl?: string;
  canPop?: boolean;
  nextScreen?: string;
  nextScreenTarget?: string;
  mode?: string;
  event?: {
    eventName: string;
    analyticsTools: string[];
    eventProperties: {
      buttonName: string;
    } & Record<string, unknown>;
  };
};

export type PortfolioTrackingBannerType = {
  title: string;
  image: string;
  description: string;
  buttonText: string;
  cta: PortfolioTrackingBannerCtaType;
  viewEvent?: {
    eventName: string;
    analyticsTools: string[];
    eventProperties: Record<string, unknown>;
  };
  pricingTier: VoucherPricingTierEnum;
};

export type NovioScoreDetailsResponseType = {
  creditScoreDetails: Partial<NovioScoreDetails>;
  creditScoreDrivers: NovioScoreDriversDetailsType[];
  customCreditScorePlan: NovioScorePlanTypeEnum | null;
  accountDetails: BureauReportAccountDetailsType[];
  novioScoreVideoDetails?: NovioScoreVideoDataType;
  isActiveNovioScoreUser: boolean;
  improvementPlanBanner?: string;
  novioScoreVideoBanner?: string;
  footerBanner: string;
  reportIssueUrl: string;
  canDownloadPdfReport: boolean;
  pdfReportDetails: PdfReportDetailsType;
  isPlanActive: boolean;
  portfolioTrackingBanner?: PortfolioTrackingBannerType;
};

export type NovioScoreNtcDetailsResponseType = {
  scoreCardDetails: Record<string, string>;
  creditScorePlanDetails: NovioScorePlan | null;
  novioScoreVideoDetails?: NovioScoreVideoDataType;
  isActiveNovioScoreUser: boolean;
  novioScoreVideoBanner?: string;
  footerBanner: string;
  isPlanActive: boolean;
  portfolioTrackingBanner?: PortfolioTrackingBannerType;
};

export type NovioScoreDriverAccountDetailsType = BureauReportAccountDetailsType & {
  icon: string;
  bankDisplayName: string;
};

export type PdfAccountDetailsType = AccountDetailResponseType & BureauReportAccountDetailsType;

export type NovioScoreDriverResponseType = {
  headerBanner: string;
  tag: string;
  tagAction: Record<string, string>;
  tips: string[];
  totalEmis: number;
  totalEmiPaidOnTime: number;
  totalOnTimePaymentPercentage: number;
  totalCreditCardBalance: number;
  totalCreditCardUsedBalance: number;
  totalCreditCardLimit: number;
  totalCreditCardUtilization: number;
  activeSecuredAccountCount: number;
  activeUnsecuredAccountCount: number;
  totalActiveAccountsCount: number;
  creditAge: CreditAgeDataType;
  totalSixMonthCreditEnquiryCount: number;
  totalSixMonthLoanEnquiryCount: number;
  accountDetails?: NovioScoreDriverAccountDetailsType[];
  lastUpdatedDate: string;
  reportIssueUrl: string;
};

export type NovioScoreTransactionHistoryType = {
  customerId: number;
  airpayTransactionId?: number;
  transactionId: number;
  amount: number;
  meta: Record<string, unknown>;
  planName: string;
  creditScorePlanId: NovioScorePlanTypeEnum;
  startDate: string;
  endDate: string;
  remark: string;
  status: NovioScorePlanStatusEnum;
  createdAt: string;
};

export type NovioScoreRefundStatusResponseType = {
  transactionId: number;
  planType?: NovioScorePlanTypeEnum;
  amount: number;
  refundStatus: RewardRefundStatus;
  refundInitiationDate?: DateTime;
};

export type NovioScorePlansResponseType = {
  scoreCardDetails: {
    color: string;
    score: string;
    title: string;
    rating: string;
    minValue: string;
    maxValue: string;
  };
  isActiveNovioScoreUser: boolean;
  plans: NovioScorePlan[];
  expertsBanners: string[];
  portfolioTrackingBanner?: PortfolioTrackingBannerType;
};

export type VideoBureauSummaryType = {
  score: number;
  minScore: number;
  maxScore: number;
  scoreRating: string;
  scoreColor: string;

  paymentHistoryValue: string;
  paymentHistoryRemark: string;
  paymentHistoryColor: string;
  paymentHistoryTotalEmiCount: number;
  paymentHistoryOnTimeEmiCount: number;
  paymentHistoryBanner: string;

  creditUsageValue: string;
  creditUsageRemark: string;
  creditUsageColor: string;
  creditUsageTotalLimit: number;
  creditUsageLimitUsed: number;
  creditUsageBanner: string;

  creditMixValue: string;
  creditMixRemark: string;
  creditMixColor: string;
  creditMixTotalActiveAccounts: number;
  creditMixTotalActiveSecuredAccounts: number;
  creditMixTotalActiveUnSecuredAccounts: number;
  creditMixBanner: string;

  creditAgeValue: string;
  creditAgeRemark: string;
  creditAgeColor: string;
  creditAgeBanner: string;

  creditEnquiriesValue: number;
  creditEnquiriesRemark: string;
  creditEnquiriesColor: string;
  totalSixMonthLoanEnquiryCount: number;
  totalSixMonthCreditEnquiryCount: number;
  creditEnquiriesBanner: string;

  accountDetails: AccountDetailResponseType[];
  activeSecuredAccountsCount: number;
  activeUnsecuredAccountsCount: number;
  activeVehicleLoanCount: number;
  activePersonalLoanCount: number;
  activeHousingLoanCount: number;
  activeEducationalLoanCount: number;
  activeBusinessLoanCount: number;
  activeAccountsCount: number;
  closedAccountsCount: number;
  activeCreditCardCount: number;
};

export type PdfBureauSummaryType = {
  bureauScore: {
    score: number;
    rating: string;
    color: string;
  };
  paymentHistory: {
    value: string;
    remark: string;
    color: string;
    totalEmiCount: number;
    onTimeEmiCount: number;
  };
  creditUsage: {
    value: string;
    remark: string;
    color: string;
    totalLimit: number;
    limitUsed: number;
  };
  creditMix: {
    value: string;
    remark: string;
    color: string;
    totalActiveAccounts: number;
    totalActiveSecuredAccounts: number;
    totalActiveUnSecuredAccounts: number;
  };
  creditAge: {
    value: string;
    remark: string;
    color: string;
  };
  creditEnquiries: {
    value: number;
    remark: string;
    color: string;
    totalSixMonthLoanEnquiryCount: number;
    totalSixMonthCreditEnquiryCount: number;
  };
  creditCardAccounts: PdfAccountDetailsType[];
  securedLoanAccounts: PdfAccountDetailsType[];
  businessLoanAccounts: PdfAccountDetailsType[];
  housingLoanAccounts: PdfAccountDetailsType[];
  vehicleLoanAccounts: PdfAccountDetailsType[];
  personalLoanAccounts: PdfAccountDetailsType[];
  educationLoanAccounts: PdfAccountDetailsType[];
  othersLoanAccounts: PdfAccountDetailsType[];
  consumerLoanAccounts: PdfAccountDetailsType[];
  primaryAccountSummary: BureauPrimaryAccountSummaryType;
  activeSecuredAccountsCount: number;
  activeUnsecuredAccountsCount: number;
  activeVehicleLoanCount: number;
  activePersonalLoanCount: number;
  activeHousingLoanCount: number;
  activeEducationalLoanCount: number;
  activeBusinessLoanCount: number;
  activeAccountsCount: number;
  closedAccountsCount: number;
  activeCreditCardCount: number;
  totalAccountsCount: number;
  totalActiveLoanAccountCount: number;

  panVariations: BureauCustomerDataVariationType[];
  birthDateVariations: BureauCustomerDataVariationType[];
  mobileVariations: BureauCustomerDataVariationType[];
  nameVariations: BureauCustomerDataVariationType[];
  emailVariations: BureauCustomerDataVariationType[];
  addressVariations: BureauCustomerDataVariationType[];
  scoreFactors: BureauScoreFactorType[];
  reportId: string | null;
  dateOfIssue: string | null;
  scoreHistory?: BureauScoreHistoryType[];
  tagActionMapping: Record<string, Record<string, string>>;
  creditEnquiresDetails: BureauReportCreditEnquiryDetailsType[];
};

export type GenerateAudioResponseType = {
  audioUrl: string;
  duration: number;
};

export type VideoPropsResponseType = {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  videoProps: Record<string, any>;
};

export type PdfReportDetailsType = {
  url: string;
  status: GenerateNovioScoreStatusEnum;
};
