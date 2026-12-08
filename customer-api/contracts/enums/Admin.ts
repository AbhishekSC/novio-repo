import BaseEnhancedModel from 'App/Models/BaseEnhancedModel';
import BureauReport from 'App/Models/BureauReport';
import Customer from 'App/Models/Customer';
import CustomerDcbSummary from 'App/Models/CustomerDcbSummary';
import CustomerSbmSummary from 'App/Models/CustomerSbmSummary';
import DcbCustomerDetail from 'App/Models/DcbCustomerDetail';
import Mobile from 'App/Models/Mobile';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';

export enum CustomerOnboardingDisplayStatusEnum {
  MOBILE_ENTERED = 'MOBILE_ENTERED',
  OTP_VERIFIED = 'OTP_VERIFIED',
  REGISTRATION_COMPLETED = 'REGISTRATION_COMPLETED',
  ACCOUNT_SUSPENDED = 'ACCOUNT_SUSPENDED',
  PAN_VERIFIED = 'PAN_VERIFIED',
  IN_PROGRESS = 'IN_PROGRESS',
}

export enum CustomerCreditCardStatusEnum {
  VERIFIED = 'Verified',
  NON_VERIFIED = 'Non Verified',
}

export enum CustomerDetailsMaskFieldEnum {
  MOBILE = 'mobile',
  PAN = 'pan',
  DATE_OF_BIRTH = 'dateOfBirth',
  BUREAU_SCORE = 'bureauScore',
  SBM_EMAIL = 'sbmEmail',
  DCB_EMAIL = 'dcbEmail',
}

export enum NovioAdminScreenEnum {
  CUSTOMER_DETAILS = 'CUSTOMER_DETAILS',
  CUSTOMER_SBM_SUMMARY = 'CUSTOMER_SBM_SUMMARY',
  CUSTOMER_DCB_SUMMARY = 'CUSTOMER_DCB_SUMMARY',
}

export enum CustomerSbmSummaryMaskFieldEnum {
  CREDIT_LIMIT = 'creditLimit',
  MARITAL_STATUS = 'maritalStatus',
  GENDER = 'gender',
  AGE = 'age',
  PERMANENT_ADDRESS = 'permanentAddress',
  PRESENT_ADDRESS = 'presentAddress',
  TOTAL_TRANSACTION_AMOUNT = 'totalTransactionAmount',
  ATM_TRANSACTION_AMOUNT = 'atmTransactionAmount',
  ONLINE_TRANSACTION_AMOUNT = 'onlineTransactionAmount',
  DOMESTIC_ATM_ENABLED = 'domesticAtmEnabled',
  DOMESTIC_POS_ENABLED = 'domesticPosEnabled',
  DOMESTIC_ONLINE_ENABLED = 'domesticOnlineEnabled',
  DOMESTIC_CONTACTLESS_ENABLED = 'domesticContactlessEnabled',
  INTERNATIONAL_ATM_ENABLED = 'internationalAtmEnabled',
  INTERNATIONAL_POS_ENABLED = 'internationalPosEnabled',
  INTERNATIONAL_ONLINE_ENABLED = 'internationalOnlineEnabled',
  INTERNATIONAL_CONTACTLESS_ENABLED = 'internationalContactlessEnabled',
}

export enum CustomerDcbSummaryMaskFieldEnum {
  CREDIT_LIMIT = 'creditLimit',
  MARITAL_STATUS = 'maritalStatus',
  GENDER = 'gender',
  AGE = 'age',
  PERMANENT_ADDRESS = 'permanentAddress',
  PRESENT_ADDRESS = 'presentAddress',
  TOTAL_TRANSACTION_AMOUNT = 'totalTransactionAmount',
  ATM_TRANSACTION_AMOUNT = 'atmTransactionAmount',
  ONLINE_TRANSACTION_AMOUNT = 'onlineTransactionAmount',
  DOMESTIC_ATM_ENABLED = 'domesticAtmEnabled',
  DOMESTIC_POS_ENABLED = 'domesticPosEnabled',
  DOMESTIC_ONLINE_ENABLED = 'domesticOnlineEnabled',
  DOMESTIC_CONTACTLESS_ENABLED = 'domesticContactlessEnabled',
  INTERNATIONAL_ATM_ENABLED = 'internationalAtmEnabled',
  INTERNATIONAL_POS_ENABLED = 'internationalPosEnabled',
  INTERNATIONAL_ONLINE_ENABLED = 'internationalOnlineEnabled',
  INTERNATIONAL_CONTACTLESS_ENABLED = 'internationalContactlessEnabled',
}

export const IgnoreMaskField = [
  'createdAt',
  'updatedAt',
  'registrationDate',
  'creditAge',
  'fdSuccessDate',
  'fdCreatedDate',
  'fdRefundDate',
  'kycCompletedDate',
  'kycInitiatedDate',
  'statusChangeDate',
  'statementGeneratedDate',
  'dispatchDate',
  'cardIssuedDate',
];

export const UnmaskCustomerResponse: Record<NovioAdminScreenEnum, Record<string, typeof BaseEnhancedModel | string>> = {
  [NovioAdminScreenEnum.CUSTOMER_DETAILS]: {
    'customerDetails.pan': Customer,
    'customerDetails.mobile': Mobile,
    'customerDetails.dateOfBirth': Customer,
    'bureauReport.bureauScoreData.bureauScore': BureauReport,
    'credilioDetails.mobile': 'FETCH_CREDILIO_DETAILS',
    'customerDetails.sbmEmail': SbmCustomerDetail,
    'customerDetails.dcbEmail': DcbCustomerDetail,
  },
  [NovioAdminScreenEnum.CUSTOMER_SBM_SUMMARY]: {
    creditLimit: CustomerSbmSummary,
    maritalStatus: CustomerSbmSummary,
    gender: CustomerSbmSummary,
    age: CustomerSbmSummary,
    permanentAddress: CustomerSbmSummary,
    presentAddress: CustomerSbmSummary,
    totalTransactionAmount: CustomerSbmSummary,
    atmTransactionAmount: CustomerSbmSummary,
    onlineTransactionAmount: CustomerSbmSummary,
    domesticAtmEnabled: CustomerSbmSummary,
    domesticPosEnabled: CustomerSbmSummary,
    domesticOnlineEnabled: CustomerSbmSummary,
    domesticContactlessEnabled: CustomerSbmSummary,
    internationalAtmEnabled: CustomerSbmSummary,
    internationalPosEnabled: CustomerSbmSummary,
    internationalOnlineEnabled: CustomerSbmSummary,
    internationalContactlessEnabled: CustomerSbmSummary,
  },
  [NovioAdminScreenEnum.CUSTOMER_DCB_SUMMARY]: {
    creditLimit: CustomerDcbSummary,
    maritalStatus: CustomerDcbSummary,
    gender: CustomerDcbSummary,
    age: CustomerDcbSummary,
    permanentAddress: CustomerDcbSummary,
    presentAddress: CustomerDcbSummary,
    totalTransactionAmount: CustomerDcbSummary,
    atmTransactionAmount: CustomerDcbSummary,
    onlineTransactionAmount: CustomerDcbSummary,
    domesticAtmEnabled: CustomerDcbSummary,
    domesticPosEnabled: CustomerDcbSummary,
    domesticOnlineEnabled: CustomerDcbSummary,
    domesticContactlessEnabled: CustomerDcbSummary,
    internationalAtmEnabled: CustomerDcbSummary,
    internationalPosEnabled: CustomerDcbSummary,
    internationalOnlineEnabled: CustomerDcbSummary,
    internationalContactlessEnabled: CustomerDcbSummary,
  },
};

export enum RetentionChannelEnum {
  NOVIO_INBOUND = 'novio Inbound',
  NOVIO_OUTBOUND = 'novio Outbound',
  NOVIO_APP = 'novio App',
  NOVIO_EMAIL = 'novio Email',
}
