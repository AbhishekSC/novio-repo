import { BureauRatingEnum } from 'Contracts/enums/Bureau';
import { NovioScoreDriverRemarkEnum, NovioScoreDriverEnum } from 'Contracts/enums/NovioScore';
import { ScoreComparisonRemarkDetailsType, ProgressDetailType } from 'Contracts/types/NovioScore';

export const GenericBankIcon = 'https://dev-cdn.credilio.in/banner/generic-bank-gxsly.png';

export const BankIconMapping: Record<string, string> = {
  'hdfc bank ltd': 'https://cdn.novio.in/static/bank-logo/ns_hdfc_bank_icon.svg',
  'hdfc credila financial services private limited': 'https://cdn.novio.in/static/bank-logo/ns_hdfc_bank_icon.svg',
  'hdfc credila financial services pvt.ltd': 'https://cdn.novio.in/static/bank-logo/ns_hdfc_bank_icon.svg',
  'hdfc limited': 'https://cdn.novio.in/static/bank-logo/ns_hdfc_bank_icon.svg',
  hdfcbankehdfcltd: 'https://cdn.novio.in/static/bank-logo/ns_hdfc_bank_icon.svg',

  'icici bank': 'https://cdn.novio.in/static/bank-logo/ns_icici_bank_icon.svg',
  'icici bank ltd': 'https://cdn.novio.in/static/bank-logo/ns_icici_bank_icon.svg',
  'icici home finance company limited': 'https://cdn.novio.in/static/bank-logo/ns_icici_bank_icon.svg',
  'icici home finance ltd': 'https://cdn.novio.in/static/bank-logo/ns_icici_bank_icon.svg',
  icicibank: 'https://cdn.novio.in/static/bank-logo/ns_icici_bank_icon.svg',
  icicibank1: 'https://cdn.novio.in/static/bank-logo/ns_icici_bank_icon.svg',

  'au small finance bank': 'https://cdn.novio.in/static/bank-logo/au-bank.png',
  'au small finance bank limited': 'https://cdn.novio.in/static/bank-logo/au-bank.png',
  'axis bank': 'https://cdn.novio.in/static/bank-logo/ns_axis_bank_icon.svg',
  'axis finance limited': 'https://cdn.novio.in/static/bank-logo/ns_axis_bank_icon.svg',
  'axis finance ltd': 'https://cdn.novio.in/static/bank-logo/ns_axis_bank_icon.svg',

  'kotak mahindra bank': 'https://cdn.novio.in/static/bank-logo/ns_kotak_mahindra_bank_icon.svg',
  'kotak mahindra bank limited': 'https://cdn.novio.in/static/bank-logo/ns_kotak_mahindra_bank_icon.svg',
  'kotak mahindra general insurance': 'https://cdn.novio.in/static/bank-logo/ns_kotak_mahindra_bank_icon.svg',
  'kotak mahindra investments ltd': 'https://cdn.novio.in/static/bank-logo/ns_kotak_mahindra_bank_icon.svg',
  'kotak mahindra investments ltd.': 'https://cdn.novio.in/static/bank-logo/ns_kotak_mahindra_bank_icon.svg',
  'kotak mahindra prime limited': 'https://cdn.novio.in/static/bank-logo/ns_kotak_mahindra_bank_icon.svg',

  'indusind bank limited': 'https://cdn.novio.in/static/bank-logo/ns_indusind_bank_icon.svg',
  'indusind bank': 'https://cdn.novio.in/static/bank-logo/ns_indusind_bank_icon.svg',

  'yes bank': 'https://cdn.novio.in/static/bank-logo/ns_yes_bank_icon.svg',

  idfc: 'https://cdn.novio.in/static/bank-logo/ns_idfc_first_bank_icon.svg',
  'idfc first bank limited': 'https://cdn.novio.in/static/bank-logo/ns_idfc_first_bank_icon.svg',
  idfcfirstbank: 'https://cdn.novio.in/static/bank-logo/ns_idfc_first_bank_icon.svg',

  'idbi bank': 'https://cdn.novio.in/static/bank-logo/ns_idbi_bank_icon.svg',
  'idbi bank ltd': 'https://cdn.novio.in/static/bank-logo/ns_idbi_bank_icon.svg',

  'federal bank': 'https://cdn.novio.in/static/bank-logo/ns_federal_bank_icon.svg',

  'bank of baroda': 'https://cdn.novio.in/static/bank-logo/ns_bank_of_baroda_icon.svg',
  'bank of india': 'https://cdn.novio.in/static/bank-logo/ns_bank_of_india_icon.svg',
  'bank of india limited': 'https://cdn.novio.in/static/bank-logo/ns_bank_of_india_icon.svg',
  'bank of maharashtra': 'https://cdn.novio.in/static/bank-logo/ns_bank_of_maharashtra_icon.svg',
  'central bank of india': 'https://cdn.novio.in/static/bank-logo/ns_central_bank_of_india.png',
  'sbi card': 'https://cdn.novio.in/static/bank-logo/sbi-icon.svg',
  'sbi cards and payment services private limited': 'https://cdn.novio.in/static/bank-logo/sbi-icon.svg',
  'state bank of india': 'https://cdn.novio.in/static/bank-logo/sbi-icon.svg',
  'union bank of india': 'https://cdn.novio.in/static/bank-logo/ns_union_bank_of_india_icon.svg',
};

export const BankDisplayNameMapping: Record<string, string> = {
  'AU Small Finance Bank': 'AU Small Finance Bank',
  'AU SMALL FINANCE BANK LIMITED': 'AU Small Finance Bank',
  'Axis Bank': 'Axis Bank',
  'Axis Finance Limited': 'Axis Group',
  'AXIS FINANCE LTD': 'Axis Group',
  'FEDERAL BANK': 'Federal Bank',
  'HDFC Bank Ltd': 'HDFC Bank',
  'HDFC CREDILA FINANCIAL SERVICES PRIVATE LIMITED': 'HDFC Group',
  'HDFC Credila Financial Services Pvt.Ltd': 'HDFC Group',
  'HDFC LIMITED': 'HDFC Bank',
  HDFCBANKeHDFCLTD: 'HDFC Bank',
  'ICICI Bank': 'ICICI Bank',
  'ICICI BANK LTD': 'ICICI Bank',
  'ICICI Home Finance Company Limited': 'ICICI Group',
  'ICICI HOME FINANCE LTD': 'ICICI Group',
  icicibank: 'ICICI Bank',
  icicibank1: 'ICICI Bank',
  'IDBI BANK': 'IDBI Bank',
  'IDBI Bank Ltd': 'IDBI Bank',
  IDFC: 'IDFC First Bank',
  'IDFC FIRST BANK LIMITED': 'IDFC First Bank',
  idfcfirstbank: 'IDFC First Bank',
  'INDUSIND BANK': 'IndusInd Bank',
  'IndusInd Bank Limited': 'IndusInd Bank',
  'KOTAK MAHINDRA BANK': 'Kotak Mahindra Bank',
  'Kotak Mahindra Bank Limited': 'Kotak Mahindra Bank',
  'Kotak Mahindra General Insurance': 'Kotak Group',
  'Kotak Mahindra Investments Ltd': 'Kotak Group',
  'KOTAK MAHINDRA INVESTMENTS LTD.': 'Kotak Group',
  'Kotak Mahindra Prime Limited': 'Kotak Group',
  'SBI CARD': 'SBI Group',
  'SBI Cards and Payment Services Private Limited': 'SBI Group',
  'State Bank of India': 'State Bank of India',
  'Yes Bank': 'YES Bank',
};

export const ScoreComparisonRemarkDetails = (
  currentScore: number,
  previousScore?: number | null,
): ScoreComparisonRemarkDetailsType => {
  if (!previousScore) {
    return {
      message: 'Your Credit Score Journey Starts Now!',
      color: '#08C270',
      backgroundColor: '#E7F9F1',
      highlightedWords: {
        text: '',
        color: '',
      },
    };
  }

  if (currentScore > previousScore) {
    return {
      message: 'Your score went up this month. ####',
      color: '#08C270',
      backgroundColor: '#E7F9F1',
      highlightedWords: {
        text: 'Keep it up!',
        color: '#08C270',
      },
    };
  } else if (currentScore < previousScore) {
    return {
      message: 'Your score went down this month. ####',
      color: '#EE4D37',
      backgroundColor: '#FCE2DD',
      highlightedWords: {
        text: 'Fix it now!',
        color: '#EE4D37',
      },
    };
  } else if (currentScore < 750) {
    return {
      message: 'Your score remains unchanged this month.',
      color: '#EF8D32',
      backgroundColor: '#FBDDC2',
      highlightedWords: {
        text: '',
        color: '',
      },
    };
  }

  return {
    message: 'Your score remains unchanged this month.',
    color: '#08C270',
    backgroundColor: '#E7F9F1',
    highlightedWords: {
      text: '',
      color: '',
    },
  };
};

export const AdverseRemarkMapping = (currentValue: number, lastValue?: number | null): Record<string, string> => {
  const previousValue = lastValue || 0;
  const subHeader = currentValue <= 1 ? `${currentValue} Account` : `${currentValue} Accounts`;
  // Case 1: No remarks ever
  if (currentValue === 0 && previousValue === 0) {
    return {
      message: 'All Clear! Your accounts are managed well.',
      subHeader,
      subHeaderColor: '#00FF00',
    };
  }

  // Case 2: Remarks increased
  if (currentValue > previousValue) {
    return {
      message: 'Caution: New adverse remarks found.',
      subHeader,
      subHeaderColor: '#FF0000',
    };
  }

  // Case 3: Cleared all remarks
  if (currentValue === 0 && previousValue > 0) {
    return {
      message: 'Good job in resolving your issue. Ensure you are fully aware to avoid any repeat in future.',
      subHeader,
      subHeaderColor: '#00FF00',
    };
  }

  // Case 4: Remarks reduced but not zero
  if (currentValue !== 0 && currentValue < previousValue) {
    return {
      message: 'You are on right path, continue to resolve your accounts with adverse remarks',
      subHeader,
      subHeaderColor: '#FFA500',
    };
  }

  // Case 5: No change in remarks
  return {
    message: 'Status unchanged. You still have adverse remarks to resolve.',
    subHeader,
    subHeaderColor: '#FFBF00',
  };
};

export const OverdueAmountMapping = (currentValue: number, lastValue?: number | null): Partial<ProgressDetailType> => {
  const previousValue = lastValue || 0;
  const subHeader = String(currentValue) || 'Amount';
  if (currentValue === 0 && previousValue === 0) {
    return {
      message: 'Well done on maintaining no overdue!',
      subHeader,
      subHeaderColor: '#00FF00',
    };
  }
  if (currentValue > previousValue) {
    return {
      message: 'Caution: New overdue payments added.',
      subHeader,
      subHeaderColor: '#FF0000',
    };
  }

  if (currentValue === 0 && previousValue > currentValue) {
    return {
      message: 'Great job clearing overdue!',
      subHeader,
      subHeaderColor: '#00FF00',
    };
  }

  if (currentValue !== 0 && currentValue < previousValue) {
    return {
      message: 'You are on right path, continue to resolve your accounts with Overdue',
      subHeader,
      subHeaderColor: '#FFA500',
    };
  }
  return {
    message: 'You still have pending overdue accounts. Please clear them.',
    subHeader,
    subHeaderColor: '#FFBF00',
  };
};

//done
export const LatePaymentCountMapping = (
  currentValue: number,
  lastValue?: number | null,
): Partial<ProgressDetailType> => {
  const previousValue = lastValue || 0;
  const subHeader = String(currentValue) || 'No Account';
  if (currentValue === 0 && previousValue === 0) {
    return {
      message: 'Good job! You have been making your payments on time.',
      subHeader,
      subHeaderColor: '#00FF00',
    };
  }

  if (currentValue > previousValue) {
    return {
      message: 'Payments delayed recently—please clear dues on time.',
      subHeader,
      subHeaderColor: '#FF0000',
    };
  }

  if (currentValue === 0 && previousValue > currentValue) {
    return {
      message: 'Great! You reduced your late payments.',
      subHeader,
      subHeaderColor: '#00FF00',
    };
  }

  if (currentValue !== 0 && currentValue < previousValue) {
    return {
      message: 'You are on right path, continue to resolve your accounts with payment',
      subHeader,
      subHeaderColor: '#00FF00',
    };
  }

  return {
    message: 'You need to make payments on time.',
    subHeader,
    subHeaderColor: '#FFBF00',
  };
};

export const CreditUsageMapping = (
  currentValue: number,
  totalCreditCardLimit: number,
  lastValue?: number | null,
): Partial<ProgressDetailType> => {
  const previousValue = lastValue || 0;
  const subHeader = String(currentValue);

  // If Credit Limit = 0
  if (!totalCreditCardLimit) {
    return {
      message: 'Limit not available. Usage cannot be calculated.',
      subHeader,
      subHeaderColor: '#FFBF00',
    };
  }

  // Last ≤ 30% AND Current ≤ 30%
  if (previousValue <= 30 && currentValue <= 30) {
    return {
      message: 'Great job on maintaining your credit usage below 30%.',
      subHeader,
      subHeaderColor: '#00FF00',
    };
  }

  // Current > Last AND Current ≥ 30%
  if (currentValue > previousValue && currentValue >= 30) {
    return {
      message: 'Your usage has gone higher - try to bring it below 30%.',
      subHeader,
      subHeaderColor: '#FF0000',
    };
  }

  // Current < Last but above 30%
  if (currentValue < previousValue && currentValue > 30) {
    return {
      message: 'Your usage has improved, continue to bring it below 30%',
      subHeader,
      subHeaderColor: '#FFA500',
    };
  }

  // Last ≥ 30% AND Current = Last
  if (previousValue >= 30 && currentValue === previousValue) {
    return {
      message: 'Your usage remains high. Try to bring it below 30%.',
      subHeader,
      subHeaderColor: '#FF0000',
    };
  }

  // Default fallback
  return {
    message: 'Your credit usage status is unchanged.',
    subHeader,
    subHeaderColor: '#FFBF00',
  };
};

export const CreditEnquiryMapping = (currentValue: number, lastValue?: number | null): Partial<ProgressDetailType> => {
  const previousValue = lastValue || 0;
  const subHeader = currentValue ? `${currentValue} - in 6 months` : 'No Enquiries';
  if (currentValue === previousValue) {
    return {
      message: 'Well done! No new enquiries from your end.',
      subHeader,
      subHeaderColor: '#00FF00',
    };
  } else if (currentValue > previousValue) {
    return {
      message: 'Frequent enquiries can reduce your score—proceed carefully.',
      subHeader,
      subHeaderColor: '#FF0000',
    };
  }
  return {
    message: 'Good job! You have reduced your credit enquiries.',
    subHeader,
    subHeaderColor: '#FFBF00',
  };
};

export const BureauRatingDisplayDetailsMapping: Record<BureauRatingEnum, Record<string, string>> = {
  [BureauRatingEnum.VERY_POOR]: {
    min: '300',
    max: '499',
    title: 'Very Poor Score',
    color: '#C74040',
    rating: 'Very Poor',
  },
  [BureauRatingEnum.POOR]: { min: '500', max: '646', title: 'Poor Score', color: '#F05F4B', rating: 'Poor' },
  [BureauRatingEnum.FAIR]: { min: '650', max: '699', title: 'Fair Score', color: '#FF975E', rating: 'Fair' },
  [BureauRatingEnum.GOOD]: { min: '700', max: '800', title: 'Good Score', color: '#08C270', rating: 'Good' },
  [BureauRatingEnum.EXCELLENT]: {
    min: '801',
    max: '900',
    title: 'Excellent Score',
    color: '#298D61',
    rating: 'Excellent',
  },
  [BureauRatingEnum.NEW_TO_CREDIT]: {
    min: '0',
    max: '299',
    title: 'New to Credit',
    color: '#ff8ba2ff',
    rating: 'New to Credit',
  },
};

export const profileColorMapping: Record<NovioScoreDriverRemarkEnum, { text: string; background: string }> = {
  [NovioScoreDriverRemarkEnum.EXCELLENT]: { text: '#298D61', background: '#E8F5E9' },
  [NovioScoreDriverRemarkEnum.GOOD]: { text: '#08C270', background: '#E8F5E9' },
  [NovioScoreDriverRemarkEnum.FAIR]: { text: '#FF975E', background: '#FFF3E0' },
  [NovioScoreDriverRemarkEnum.NEEDS_HELP]: { text: '#C74040', background: '#FFEBEE' },
};

export const BureauScoreTargetMapping = (score: number): number => {
  if (score < 650) {
    return 750;
  } else if (score < 800) {
    return 800;
  } else if (score < 850) {
    return 850;
  } else if (score <= 900) {
    return 875;
  } else {
    return 900;
  }
};

export const PaymentHistoryTips = [
  'https://cdn.novio.in/static/credit-score/tips/payment-history/tip-1.png',
  'https://cdn.novio.in/static/credit-score/tips/payment-history/tip-2.png',
  'https://cdn.novio.in/static/credit-score/tips/payment-history/tip-3.png',
];

export const CreditUtilizationTips = [
  'https://cdn.novio.in/static/credit-score/tips/credit-usage/tip-1.png',
  'https://cdn.novio.in/static/credit-score/tips/credit-usage/tip-3.png',
  'https://cdn.novio.in/static/credit-score/tips/credit-usage/tip-4.png',
  'https://cdn.novio.in/static/credit-score/tips/credit-usage/tip-2.png',
];

export const CreditEnquiryTips = [
  'https://cdn.novio.in/static/credit-score/tips/credit-enquiries/tip-4.png',
  'https://cdn.novio.in/static/credit-score/tips/credit-enquiries/tips-2.png',
  'https://cdn.novio.in/static/credit-score/tips/credit-enquiries/tip-1.png',
  'https://cdn.novio.in/static/credit-score/tips/credit-enquiries/tip-3.png',
];

export const CreditAgeTips = [
  'https://cdn.novio.in/static/credit-score/tips/credit-age/tip-2.png',
  'https://cdn.novio.in/static/credit-score/tips/credit-age/tip-1.png',
];

export const CreditMixTips = [
  'https://cdn.novio.in/static/credit-score/tips/credit-mix/tip-5.png',
  'https://cdn.novio.in/static/credit-score/tips/credit-mix/tip-3.png',
  'https://cdn.novio.in/static/credit-score/tips/credit-mix/tip-4.png',
  'https://cdn.novio.in/static/credit-score/tips/credit-mix/tip-2.png',
  'https://cdn.novio.in/static/credit-score/tips/credit-mix/tip-1.png',
];

export const CreditScoreDriverHeaderBannerMapping: Record<NovioScoreDriverEnum, string> = {
  [NovioScoreDriverEnum.PAYMENT_HISTORY]: 'https://cdn.novio.in/static/credit-score/banners/payment-history-1.png',
  [NovioScoreDriverEnum.CREDIT_USAGE]: 'https://cdn.novio.in/static/credit-score/banners/credit-usege-1.png',
  [NovioScoreDriverEnum.CREDIT_AGE]: 'https://cdn.novio.in/static/credit-score/banners/credit-age-1.png',
  [NovioScoreDriverEnum.CREDIT_MIX]: 'https://cdn.novio.in/static/credit-score/banners/credit-mix-1.png',
  [NovioScoreDriverEnum.CREDIT_ENQUIRIES]: 'https://cdn.novio.in/static/credit-score/banners/credit-enq-1.png',
};

export const CRIF_REPORT_GRIEVANCE_URL = 'https://www.crifhighmark.com/consumer-grievance';
export const NOVIO_SCORE_FOOTER_BANNER = 'https://cdn.novio.in/static/credit-score/banners/credit-score-footer.png';
export const NOVIO_SCORE_LOCKED_VIDEO_THUMBNAIL =
  'https://cdn.novio.in/static/credit-score/banners/improvement-plan-locked-video.png';
export const NOVIO_SCORE_VIDEO_THUMBNAIL = 'https://cdn.novio.in/static/credit-score/banners/video-thumbnail.jpg';
export const NOVIO_SCORE_VIDEO_HISTORY_THUMBNAIL =
  'https://cdn.novio.in/static/credit-score/banners/video-history-thumbnail.png';
export const NOVIO_SCORE_EXPERT_BANNER_1 = 'https://cdn.novio.in/static/credit-score/banners/experts.png';

export const PORTFOLIO_TRACKING_BANNER_IMAGE = 'https://cdn.novio.in/static/images/ns-banner-image.svg';

export const tagActionTnCMessage =
  'The broad-classification of the credit scores within different ranges (i.e. excellent, good, fair etc.) is solely based on the credit report details (and not any other external parameters). These are based on novio’s own criteria to classify it in either of the above-mentioned categories. The classification is solely novio’s opinion for educational purposes and does not guarantee any credit approval from partner and non-partner banks.';

export const tagActionMapping: Record<NovioScoreDriverEnum, Record<NovioScoreDriverRemarkEnum | string, string>> = {
  [NovioScoreDriverEnum.PAYMENT_HISTORY]: {
    excellent: 'If no late payment in last 36 Months',
    good: 'If no late payment in the last year and less than 2 late payments in last 36 months',
    fair: 'If 1 late payment in the last year or more than 2 late payments in last 36 months',
    needHelp: 'If more than 1 late payment in the last year',
    message: tagActionTnCMessage,
  },
  [NovioScoreDriverEnum.CREDIT_USAGE]: {
    excellent: '<10%',
    good: '10%-29%',
    fair: '30%–40%',
    needHelp: '>40%',
    message: tagActionTnCMessage,
  },
  [NovioScoreDriverEnum.CREDIT_MIX]: {
    excellent: '1 to 2 secured & 1 to 4 unsecured lines each.',
    good: '1 to 2 secured & 5 to 6 unsecured lines each.',
    fair: 'secured > 2 & 1 to 10 unsecured lines.',
    needHelp: '0 unsecured or 0 or > 10 secured lines',
    message: tagActionTnCMessage,
  },
  [NovioScoreDriverEnum.CREDIT_AGE]: {
    excellent: '>60 months.',
    good: '37 – 60 months',
    fair: '13 – 36 months',
    needHelp: '<13 months',
    message: tagActionTnCMessage,
  },
  [NovioScoreDriverEnum.CREDIT_ENQUIRIES]: {
    excellent: 'up to 3 in the last 6 months followed by opening of a new tradeline',
    good: 'up to 3 in the last 6 months',
    fair: 'up to 6 in the last 6 months',
    needHelp: '>6 in the last 6 months',
    message: tagActionTnCMessage,
  },
};

export const NovioScoreDriverRemarkDisplayValues = {
  [NovioScoreDriverRemarkEnum.EXCELLENT]: 'Excellent',
  [NovioScoreDriverRemarkEnum.GOOD]: 'Good',
  [NovioScoreDriverRemarkEnum.FAIR]: 'Fair',
  [NovioScoreDriverRemarkEnum.NEEDS_HELP]: 'Needs Help',
};
