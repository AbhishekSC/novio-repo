import BureauReport from 'App/Models/BureauReport';
import { CountType } from 'Contracts/types/Core';
import { BureauAccountSecurityStatusEnum, BureauRatingEnum, BureauReportTypeEnum } from 'Contracts/enums/Bureau';
import { DateTime } from 'luxon';
import { GenderEnum } from 'Contracts/enums/GenderEnum';

export type BureauAddressType = {
  addressLineOne: string;
  addressLineTwo: string;
  addressLineThree: string;
  pincode?: number;
  city: string;
  state: string;
  landmark: string;
};

export type BureauReportCountType = BureauReport & Partial<CountType>;

export type BureauReportEnquiresType = {
  last7Days: number;
  last30Days: number;
  last90Days: number;
  last180Days: number;
};

export type BureauReportAccountDetailsType = {
  accountType: string;
  isCreditCardAccount: boolean;
  isLoanAccount: boolean;
  isSecuredLoanAccount: boolean;
  isBusinessLoanAccount: boolean;
  isHousingLoanAccount: boolean;
  isVehicleLoanAccount: boolean;
  isPersonalLoanAccount: boolean;
  isEducationLoanAccount: boolean;
  isConsumerLoanAccount: boolean;
  accountNo: string;
  ownership: string;
  dateReported: string;
  accountStatus: string;
  dateOpened: string;
  highestCredit: string;
  overdueAmount: string;
  bankName: string;
  daysPastDue: DaysPastDueType[];
  emiCount: number;
  emiOnTimeCount: number;
  onTimePaymentPercentage: number;
  disbursedAmount: string;
  creditCardLimit: string;
  availableBalance: number | null;
  usedBalance: number;
  creditCardUtilization: number;
  creditAge: CreditAgeDataType;
  securityStatus: BureauAccountSecurityStatusEnum;
  dpdCountInThreeMonths: number;
  dpdCountInSixMonths: number;
  dpdCountInTwelveMonths: number;
  dpdCountInTwentyFourMonths: number;
  dpdCountInThirtySixMonths: number;
  maxDpdDaysInThreeMonths: number;
  maxDpdDaysInSixMonths: number;
  maxDpdDaysInTwelveMonths: number;
  maxDpdDaysInTwentyFourMonths: number;
  maxDpdDaysInThirtySixMonths: number;
  hasHighestDpdCountInTwelveMonths: boolean;
  hasHighestDpdCountInTwentyFourMonths: boolean;
  hasHighestDpdCountInThirtySixMonths: boolean;
  closedDate: string | null;
  cashLimit: string | null;
  occupation: string | null;
  interestRate: string;
  originalTerm: number;
  suitFiledDate: string | null;
  writeOffDate: string | null;
  actualPayment: string | null;
  accountRemarks: string | null;
  accountInDispute: string | null;
  installmentAmount: string | null;
  lastPaymentDate: string | null;
  lastPaidAmount: string | null;
  repaymentTenure: string;
  termToMaturity: number;
  creditGrantorType: string | null;
  creditGrantorGroup: string | null;
  installmentFrequency: string | null;
  principalWriteOffAmt: string | null;
  writtenOffSettledStatus: string | null;
  suitFiledWilfulDefaultStatus: string | null;
};

export type CreditAgeDataType = {
  years: number;
  months: number;
  days: number;
};

export type DaysPastDueType = {
  year: string;
  month: string;
  days: string;
  overdueAmount: number;
};

export type VintageDateAndBankNamesType = {
  date: DateTime;
  bankName: string;
  accountType: string;
  accountStatus: string;
};

export type BureauAddress = {
  addressLineOne: string;
  addressLineTwo: string;
  addressLineThree: string;
  pincode?: number;
  landmark: string;
};

export type EmiAndCreditLimitDetailsType = {
  totalHomeLoanEmi: number;
  totalAutoLoanEmi: number;
  totalPersonalLoanEmi: number;
  otherUnsecuredLoanEmi: number;
  totalOtherLoanEmi: number;
  maxAutoLoanEmi: number;
  maxPersonalLoanEmi: number;
  maxAutoLoan: number;
  maxPersonalLoan: number;
  maxCreditLimit: number;
  totalCcOutstandingBalance: number;
};

export type BureauScoreHistoryType = { year: number; month: number; score: number };

export type BureauReportDataType = {
  score: number;
  lastUpdatedDate: string;
  birthDate: string | null;
  email: string | null;
  gender?: GenderEnum;
  pan: string | null;
  unmaskedPan: string | null;
  addresses: BureauAddress[];
  primaryAccountSummary: BureauPrimaryAccountSummaryType;
  secondaryAccountSummary: BureauSecondaryAccountSummaryType;
  groupAccountSummary: BureauGroupAccountSummaryType;
  additionalSummary: BureauAdditionalSummaryType[];
  totalOneMonthEnquiriesCount: number;
  totalThreeMonthsEnquiriesCount: number;
  totalSixMonthsEnquiriesCount: number;
  currentOverdueAmount: number;
  maxDpdDaysInThreeMonths: number;
  maxDpdDaysInSixMonths: number;
  maxDpdDaysInTwelveMonths: number;
  maxDpdDaysInTwentyFourMonths: number;
  maxDpdDaysInThirtySixMonths: number;
  dpdCountInThreeMonths: number;
  dpdCountInSixMonths: number;
  dpdCountInTwelveMonths: number;
  dpdCountInTwentyFourMonths: number;
  dpdCountInThirtySixMonths: number;
  overdueAmountInThreeMonths: number;
  overdueAmountInSixMonths: number;
  overdueAmountInTwelveMonths: number;
  overdueAmountInTwentyFourMonths: number;
  overdueAmountInThirtySixMonths: number;
  maxCreditLimitAmount: number;
  maxHighestCreditLimit: number;
  emiAndCreditLimitDetails: EmiAndCreditLimitDetailsType;
  settledAccountsCount: string;
  totalOutstanding: string | null;
  unSecuredOutstanding: string | null;
  securedOutstanding: string | null;
  settledAmount: string | null;
  creditEnquires: BureauReportEnquiresType;
  nonCreditEnquires: BureauReportEnquiresType;
  accountDetails: BureauReportAccountDetailsType[];
  activeCreditCardAccounts: BureauReportAccountDetailsType[];
  totalHomeLoanEmi: number;
  totalPersonalLoanEmi: number;
  totalOtherLoanEmi: number;
  totalCreditCardEmi: number;
  totalConsumerLoanEmi: number;
  creditEnquiresDetails: BureauReportCreditEnquiryDetailsType[];
  doesCustomerHasBadSettlementAmount: boolean;
  doesCustomerHasBadPaymentRating: boolean;
  doesCustomerHasBadAssetClassification: boolean;
  minimumVintageDate: string | null;
  creditCardMinimumVintageDate: string | null;
  daysPastDue: DaysPastDueType[];
  vintageDateAndBankNames: VintageDateAndBankNamesType[];
  rating: BureauRatingEnum;
  scoreHistory?: BureauScoreHistoryType[];
  totalEmiCount: number;
  totalEmiOnTimeCount: number;
  totalLatePaymentCount: number;
  totalOnTimePaymentPercentage: number;
  totalCreditCardLimit: number;
  totalCreditCardAvailableBalance: number;
  totalCreditCardUsedBalance: number;
  totalCreditCardUtilization: number;
  latestAccountOpenDate: string | null;
  totalSecuredAccountCount: number;
  totalUnsecuredAccountCount: number;
  totalActiveAccountsCount: number;
  totalInActiveAccountsCount: number;
  totalAccountsCount: number;
  creditAge: CreditAgeDataType;
  activeCreditAge: CreditAgeDataType;
  totalThreeMonthCreditCardEnquiryCount: number;
  totalThreeMonthLoanEnquiryCount: number;
  totalSixMonthCreditCardEnquiryCount: number;
  totalSixMonthLoanEnquiryCount: number;
  totalOverdueAmount: number;
  totalActiveLoanAccountCount: number;
  totalInactiveLoanAccountCount: number;
  totalActiveUnsecuredAccountCount: number;
  totalActiveSecuredAccountCount: number;
  totalActivePersonalLoanCount: number;
  totalActiveVehicleLoanCount: number;
  totalActiveEducationalLoanCount: number;
  totalActiveHousingLoanCount: number;
  totalActiveBusinessLoanCount: number;
  totalActiveCreditCardCount: number;
  totalAdvereseRemarkedAccountCount: number;
  panVariations: BureauCustomerDataVariationType[];
  birthDateVariations: BureauCustomerDataVariationType[];
  mobileVariations: BureauCustomerDataVariationType[];
  nameVariations: BureauCustomerDataVariationType[];
  emailVariations: BureauCustomerDataVariationType[];
  addressVariations: BureauCustomerDataVariationType[];
  employmentDetails: BureauEmploymentDetailType[];
  scoreFactors: BureauScoreFactorType[];
  reportId: string | null;
  dateOfIssue: string | null;
};

export type BureauPrimaryAccountSummaryType = {
  activeAccounts: number;
  overdueAccounts: number;
  securedAccounts: number;
  totalAmtOverdue: number;
  untaggedAccounts: number;
  numberOfAccounts: number;
  unsecuredAccounts: number;
  totalDisbursedAmt: number;
  totalSanctionedAmt: number;
  totalCurrentBalance: number;
  currentBalanceSecured: number;
  currentBalanceUnsecured: number;
};
export type BureauSecondaryAccountSummaryType = Omit<
  BureauPrimaryAccountSummaryType,
  'currentBalanceSecured' | 'currentBalanceUnsecured'
>;

export type BureauGroupAccountSummaryType = {
  noOfOwnMfis: number;
  activeAccounts: number;
  closedAccounts: number;
  noOfOtherMfis: number;
  overdueAccounts: number;
  numberOfAccounts: number;
  maxWorstDelinquency: number;
  totalOwnOverdueAmt: number;
  totalOtherOverdueAmt: number;
  totalOwnDisbursedAmt: number;
  totalOtherDisbursedAmt: number;
  totalOwnCurrentBalance: number;
  totalOwnInstallmentAmt: number;
  totalOtherCurrentBalance: number;
  totalOtherInstallmentAmt: number;
};

export type BureauAdditionalSummaryType = {
  attrName: string;
  attrValue: string;
};

export type BureauCustomerDataVariationType = {
  value: string;
  reportedDate: string;
  loanTypeAssoc: string;
  sourceIndicator: string;
  firstReportedDate: string;
};

export type BureauEmploymentDetailType = {
  accountType: string;
  occupation: string;
  lastReportedDate: string;
  sourceIndicator: string;
  firstReportedDate: string;
};

export type BureauReportCreditEnquiryDetailsType = {
  bankName?: string;
  enquiryReason?: string;
  enquiryDate?: string;
};

export type InsightsType = { icon: string; title: string; body: string }[];

export type BureauRatingDetailsType = {
  [key in BureauRatingEnum]: {
    min: number;
    max: number;
    color: string;
    description: string;
    descriptionColor: string;
    insights: InsightsType;
  };
};

export type GetCustomerBureauScoreType = {
  bureauScore: BureauRatingEnum;
  isBureauMaskedMobile: boolean;
};

export type BureauReportType = {
  fetchDate: DateTime;
  refreshDate: DateTime;
  lastScoreDifference: number;
  report: BureauReportDataType;
  type: BureauReportTypeEnum;
  isCrif: boolean;
};

export const BureauReportFetchInterval = 1;

export type BureauSummaryDataType = {
  currentReportFetchDate: string | null;
  currentUpdateAdverseRemarkAccountCount: number;
  lastUpdateAdverseRemarkAccountCount: number | null;
  currentUpdateOverdueAmount: number;
  lastUpdateOverdueAmount: number | null;
  currentUpdateLatePaymentCount: number;
  lastUpdateLatePaymentCount: number | null;
  currentUpdateCreditUsage: number;
  lastUpdateCreditUsage: number | null;
  currentUpdateSixMonthsEnquiryCount: number;
  lastUpdateSixMonthsEnquiryCount: number | null;
  lastUpdateScore: number | null;
  isFirstReport?: boolean;
} & BureauReportDataType;

export type AccountDetailResponseType = {
  hasHighestDpdCountInTwelveMonths: boolean;
  bankName: string;
  accountNo: string;
  creditAge: CreditAgeDataType;
  ownership: string;
  dateOpened: string;
  limitUsed: number;
  creditLimit: number;
  accountType: string;
  isCreditCardAccount: boolean;
  isLoanAccount: boolean;
  daysPastDue: DaysPastDueType[];
  dateReported: string;
  accountStatus: string;
  overdueAmount: string;
  highestCredit: string;
  currentBalance: string;
  securityStatus: string;
  creditCardLimit: string;
  disbursedAmount: string;
  totalCreditBalance: number;
  creditCardUtilization: number | null;
  emiCount: number;
  emiOnTimeCount: number;
  icon: string;
  bankDisplayName: string;
};

export type BureauScoreFactorType = {
  description: string;
  impact: 'POSITIVE' | 'NEGATIVE';
};
