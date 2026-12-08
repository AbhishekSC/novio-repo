import {
  CustomerTypeEnum,
  IobEmploymentTypeEnum,
  IobStatusEnum,
  IobSubStatusEnum,
  IobWebhookEventNamesEnum,
} from 'Contracts/enums/Iob';
import { RazorpayPaymentStatusEnum } from 'Contracts/enums/Razorpay';

export const IobSubStatusDisplayMapping: Record<IobSubStatusEnum, string> = {
  [IobSubStatusEnum.DROPPED_AT_TNC_SCREEN]: 'Dropped @TnC Screen',
  [IobSubStatusEnum.DROPPED_AT_EMAIL_SCREEN]: 'Dropped @Email Screen',
  [IobSubStatusEnum.DROPPED_AT_PAN_SCREEN]: 'Dropped @PAN Screen',
  [IobSubStatusEnum.PAN_DETAILS_SUBMITTED]: 'PAN Details Submitted',
  [IobSubStatusEnum.DROPPED_AT_PAN_SCREEN_RETRY]: 'Dropped @PAN Screen Retry',
  [IobSubStatusEnum.DROPPED_AT_AADHAAR_SCREEN]: 'Dropped @Aadhaar Screen',
  [IobSubStatusEnum.DROPPED_AT_AADHAAR_OTP_SCREEN]: 'Dropped @Aadhaar OTP Screen',
  [IobSubStatusEnum.DROPPED_AT_FD_SCREEN]: 'Dropped @FD Screen',
  [IobSubStatusEnum.DROPPED_AT_BANK_ACCOUNT_DETAILS]: 'Dropped @Bank Account Details',
  [IobSubStatusEnum.BANK_ACCOUNT_DETAILS_VERIFIED]: 'Bank Account Details Verified',
  [IobSubStatusEnum.PAYMENT_INITIATED]: 'Payment Initiated',
  [IobSubStatusEnum.PAYMENT_PROCESSING]: 'Payment Processing',
  [IobSubStatusEnum.PAYMENT_FAILED_CUSTOMER_TO_RETRY]: 'Payment Failed-Customer to Retry',
  [IobSubStatusEnum.PAYMENT_REFUNDED]: 'Payment Refunded',
  [IobSubStatusEnum.PAYMENT_SUCCESSFUL]: 'Payment Successful',
  [IobSubStatusEnum.BANK_VERIFICATION_PENDING_SCREEN]: 'Bank Verification Pending Screen',
  [IobSubStatusEnum.BANK_VERIFICATION_RETRY]: 'Bank Verification Retry',
  [IobSubStatusEnum.DROPPED_AT_PERSONAL_INFORMATION_SCREEN]: 'Dropped @Personal Information Screen',
  [IobSubStatusEnum.DROPPED_AT_EMPLOYMENT_DETAILS_SCREEN]: 'Dropped @Employment Details Screen',
  [IobSubStatusEnum.DROPPED_AT_ADDITIONAL_INFORMATION_SCREEN]: 'Dropped @Additional Information Screen',
  [IobSubStatusEnum.DROPPED_AT_RELIGION_SCREEN]: 'Dropped @Religion Screen',
  [IobSubStatusEnum.DROPPED_AT_CASTE_SCREEN]: 'Dropped @Caste Status Screen',
  [IobSubStatusEnum.DROPPED_AT_ADDRESS_SCREEN]: 'Dropped @Address Screen',
  [IobSubStatusEnum.DROPPED_AT_REVIEW_SCREEN]: 'Dropped @Review Screen',
  [IobSubStatusEnum.DROPPED_AT_NOMINEE_SCREEN]: 'Dropped @Nominee Screen',
  [IobSubStatusEnum.DROPPED_AT_NAME_ON_CARD_SCREEN]: 'Dropped @Name on Card Screen',
  [IobSubStatusEnum.DROPPED_AT_VKYC_SCREEN]: 'Dropped @VKYC Screen',
  [IobSubStatusEnum.VKYC_IN_PROGRESS]: 'VKYC In Progress',
  [IobSubStatusEnum.PERSONAL_DETAILS_SUBMITTED]: 'Personal Details Submitted',
  [IobSubStatusEnum.NAME_ON_CARD_RETRY]: 'Name on Card Retry',
  [IobSubStatusEnum.RETRY_VKYC]: 'Retry VKYC',
  [IobSubStatusEnum.VKYC_DECISION_PENDING]: 'VKYC Decision Pending',
  [IobSubStatusEnum.VKYC_REJECT]: 'VKYC Reject',
  [IobSubStatusEnum.FRAUD_ACCOUNT]: 'Fraud Account',
  [IobSubStatusEnum.AML_REJECT]: 'AML Reject',
  [IobSubStatusEnum.NEGATIVE_LIST]: 'Negative List',
  [IobSubStatusEnum.HIGH_RISK_REJECT]: 'High Risk Reject',
  [IobSubStatusEnum.APPLICATION_DECISION_PENDING]: 'Application Decision Pending',
  [IobSubStatusEnum.ETB_CUSTOMER]: 'ETB Customer',
  [IobSubStatusEnum.ETCC_CUSTOMER]: 'ETCC Customer',
  [IobSubStatusEnum.REDO_FD_PAYMENT]: 'Redo FD Payment',
  [IobSubStatusEnum.INITIATE_NEW_APPLICATION]: 'Initiate New Application',
  [IobSubStatusEnum.INCOMPLETE_KYC_DETAILS]: 'Incomplete KYC Details',
};

export const IOB_OCCUPATION_TYPE_CODES: Record<IobEmploymentTypeEnum, string> = {
  [IobEmploymentTypeEnum.SALARIED]: '524',
  [IobEmploymentTypeEnum.SELF_EMPLOYED]: '525',
  [IobEmploymentTypeEnum.RETIRED]: '526',
  [IobEmploymentTypeEnum.HOUSEWIFE]: '528',
  [IobEmploymentTypeEnum.UNEMPLOYED]: '531',
  [IobEmploymentTypeEnum.STUDENT]: '529',
};

export const IOB_CUSTOMER_TYPE_CODES: Record<IobEmploymentTypeEnum, string> = {
  [IobEmploymentTypeEnum.SALARIED]: '032',
  [IobEmploymentTypeEnum.SELF_EMPLOYED]: '033',
  [IobEmploymentTypeEnum.RETIRED]: '034',
  [IobEmploymentTypeEnum.HOUSEWIFE]: '036',
  [IobEmploymentTypeEnum.UNEMPLOYED]: '999',
  [IobEmploymentTypeEnum.STUDENT]: '037',
};

export const IOB_SOURCE_OF_INCOME_CODES: Record<IobEmploymentTypeEnum, string> = {
  [IobEmploymentTypeEnum.SALARIED]: 'SALRY',
  [IobEmploymentTypeEnum.SELF_EMPLOYED]: 'BUSNS',
  [IobEmploymentTypeEnum.RETIRED]: 'PENSN',
  [IobEmploymentTypeEnum.HOUSEWIFE]: 'OTHRS',
  [IobEmploymentTypeEnum.UNEMPLOYED]: 'OTHRS',
  [IobEmploymentTypeEnum.STUDENT]: 'OTHRS',
};

export const IOB_EMPLOYMENT_STATUS_CODES: Record<IobEmploymentTypeEnum, string> = {
  [IobEmploymentTypeEnum.SALARIED]: 'SALARIED',
  [IobEmploymentTypeEnum.SELF_EMPLOYED]: 'SELF EMPLOYED',
  [IobEmploymentTypeEnum.RETIRED]: 'RETIRED',
  [IobEmploymentTypeEnum.HOUSEWIFE]: 'HOUSEWIFE',
  [IobEmploymentTypeEnum.UNEMPLOYED]: 'UNEMPLOYED',
  [IobEmploymentTypeEnum.STUDENT]: 'UNEMPLOYED',
};

export const IOB_INCOME_NATURE_CODES: Record<IobEmploymentTypeEnum, string> = {
  [IobEmploymentTypeEnum.SALARIED]: 'Stable',
  [IobEmploymentTypeEnum.SELF_EMPLOYED]: 'Unstable',
  [IobEmploymentTypeEnum.RETIRED]: 'Stable',
  [IobEmploymentTypeEnum.HOUSEWIFE]: 'Unstable',
  [IobEmploymentTypeEnum.UNEMPLOYED]: 'Unstable',
  [IobEmploymentTypeEnum.STUDENT]: 'Unstable',
};

export const IOB_RELIGION_CODES: Record<string, string> = {
  HINDU: 'H',
  MUSLIM: 'I',
  CHRISTIAN: 'C',
  SIKH: 'S',
  BUDDHIST: 'B',
  JAIN: 'J',
  ZOROASTRIAN: 'Z',
  OTHERS: 'R',
  NOT_APPLICABLE: 'N',
};

export const IOB_MARITAL_STATUS_CODES: Record<string, string> = {
  SINGLE: '001',
  MARRIED: '002',
  DIVORCED: '003',
  WIDOWED: '004',
  OTHERS: '999',
};

export const IOB_SOCIAL_STATUS_CODES: Record<string, string> = {
  SC: '001',
  ST: '002',
  OBC: '005',
  GENERAL: '006',
  OTHERS: '999',
};

export const IOB_SALUTATION_CODES: Record<string, string> = {
  MR: 'MR.',
  MRS: 'MRS.',
  MS: 'MS.',
  MISS: 'MS.',
  DR: 'DR',
  MASTER: 'MSTER',
};

export const IOB_NOMINEE_RELATIONSHIP_CODES: Record<string, string> = {
  FATHER: '101',
  MOTHER: '102',
  HUSBAND: '103',
  WIFE: '104',
  SON: '105',
  DAUGHTER: '106',
  BROTHER: '107',
  SISTER: '108',
  GRANDMOTHER: '110',
  GRANDSON: '111',
  GRANDDAUGHTER: '112',
  OTHER: '60',
};

export const PaymentStatusToIobSubStatusMap: Record<
  Exclude<RazorpayPaymentStatusEnum, RazorpayPaymentStatusEnum.CAPTURED>,
  { status: IobStatusEnum; subStatus: IobSubStatusEnum }
> = {
  [RazorpayPaymentStatusEnum.CREATED]: {
    status: IobStatusEnum.FD_PAYMENT,
    subStatus: IobSubStatusEnum.PAYMENT_PROCESSING,
  },
  [RazorpayPaymentStatusEnum.AUTHORIZED]: {
    status: IobStatusEnum.FD_PAYMENT,
    subStatus: IobSubStatusEnum.PAYMENT_PROCESSING,
  },
  [RazorpayPaymentStatusEnum.FAILED]: {
    status: IobStatusEnum.FD_PAYMENT,
    subStatus: IobSubStatusEnum.DROPPED_AT_FD_SCREEN,
  },
  [RazorpayPaymentStatusEnum.REFUNDED]: {
    status: IobStatusEnum.FD_PAYMENT,
    subStatus: IobSubStatusEnum.DROPPED_AT_FD_SCREEN,
  },
};

export const CapturedPaymentStatusToIobSubStatusMap: Record<
  CustomerTypeEnum,
  { status: IobStatusEnum; subStatus: IobSubStatusEnum }
> = {
  [CustomerTypeEnum.NTB]: {
    status: IobStatusEnum.PERSONAL_DETAILS,
    subStatus: IobSubStatusEnum.DROPPED_AT_PERSONAL_INFORMATION_SCREEN,
  },
  [CustomerTypeEnum.ETB]: {
    status: IobStatusEnum.PERSONAL_DETAILS,
    subStatus: IobSubStatusEnum.DROPPED_AT_PERSONAL_INFORMATION_SCREEN,
  },
};

export const IobWebhookEventMapping: Record<string, IobWebhookEventNamesEnum> = {
  [IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_ACTIVATE_PHYSICAL_ACTIVATION_FAILURE]:
    IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_ACTIVATE_PHYSICAL_ACTIVATION_FAILURE,
  [IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_ACTIVATE_PHYSICAL_SUCCESS]:
    IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_ACTIVATE_PHYSICAL_SUCCESS,
  [IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_ACTIVATE_VIRTUAL_SUCCESS]:
    IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_ACTIVATE_VIRTUAL_SUCCESS,
  [IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_CLOSURE_COMPLETED]:
    IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_CLOSURE_COMPLETED,
  [IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_CLOSURE_OTP_VALIDATE]:
    IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_CLOSURE_OTP_VALIDATE,
  [IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_ENHANCE_LIMIT_INITIATED]:
    IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_ENHANCE_LIMIT_INITIATED,
  [IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_NO_TRANSACTION_BILLING_MONTH]:
    IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_NO_TRANSACTION_BILLING_MONTH,
  [IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_PAYBILL_PAYMENT_STATUS]:
    IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_PAYBILL_PAYMENT_STATUS,
  [IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_RETAIN_OTP_VALIDATE]:
    IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_RETAIN_OTP_VALIDATE,
  [IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_SET_BILLING_CYCLE]:
    IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_SET_BILLING_CYCLE,
  [IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_STATEMENT_GENERATION]:
    IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_STATEMENT_GENERATION,
  [IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_UTILIZATION]: IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_UTILIZATION,
  [IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_REWARDS]: IobWebhookEventNamesEnum.BANKING_CREDIT_CARD_REWARDS,
};
