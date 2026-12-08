// IOB Response Codes
export const IOB_RESPONSE_CODES = {
  SUCCESS: '1',
  FAILURE: '0',
} as const;

// IOB OAuth Token Scopes (from documentation)
export const IOB_TOKEN_SCOPES = {
  PAN_VALIDATION: 'validate',
  AADHAAR_VALIDATION: 'AadhaarValidation1',
  DEPOSIT_ACCOUNT_INQUIRY: 'DepositAccountInquiry',
  DEPOSIT_ACCOUNT_OPENING: 'DepositAccountOpening',
  AML_COLENDING_CHECK: 'AMLCoLendingCheck',
  CHECK_NEGATIVE_LIST: 'negative',
  RISK_PROFILE: 'risk',
  CREATE_CIF: 'createcif',
  INQUIRE_CIF: 'inquirecif',
  VKYC_DATA: 'VKYCData',
  VKYC_AUTH: 'VKYCAuth',
  VKYC_STATUS: 'VKYCStatus',
  FETCH_INTEREST_RATE: 'FetchInterestRate',
  MODAL_DEPOSIT: 'ModalDeposit',
  LIEN_MARK_UNMARK: 'LienMark',
  DEDUPE_SERVICE: 'dedupe',
  AADHAAR_VAULT_STORE: 'store',
  AADHAAR_VAULT_RETRIEVE: 'Retrieve',
} as const;

// IOB Token Endpoints (relative paths from documentation)
export const IOB_TOKEN_ENDPOINTS = {
  PAN_VALIDATION: '/panvalidation-oauth/oauth2/token',
  AADHAAR_VALIDATION: '/npci-aadhaarvalidation1-oauth/oauth2/token',
  DEPOSIT_ACCOUNT_INQUIRY: '/cbs-depositaccountinquiry-oauth/oauth2/token',
  DEPOSIT_ACCOUNT_OPENING: '/cbs-depositaccountopening-oauth/oauth2/token',
  AML_COLENDING_CHECK: '/cbs-amlcolendingcheck-oauth/oauth2/token',
  CHECK_NEGATIVE_LIST: '/checknegativelist-oauth/oauth2/token',
  RISK_PROFILE: '/riskprofile-oauth/oauth2/token',
  CREATE_CIF: '/createcif/oauth2/token',
  INQUIRE_CIF: '/inquirecif/oauth2/token',
  VKYC_DATA: '/vcip-data-oauth/oauth2/token',
  VKYC_AUTH: '/vcip-auth-oauth/oauth2/token',
  VKYC_STATUS: '/vcip-status-oauth/oauth2/token',
  FETCH_INTEREST_RATE: '/cbs-fetchinterestrate-oauth/oauth2/token',
  MODAL_DEPOSIT: '/cbs-modaldeposit-oauth/oauth2/token',
  LIEN_MARK_UNMARK: '/cbs-lienmarkunmark/oauth2/token',
  DEDUPE_SERVICE: '/dedupeservice/oauth2/token',
  AADHAAR_VAULT_STORE: '/aadhaarvault-store-oauth/oauth2/token',
  AADHAAR_VAULT_RETRIEVE: '/aadhaarvault-retrieve-oauth/oauth2/token',
} as const;

// IOB API Endpoints (relative paths from documentation)
export const IOB_API_ENDPOINTS = {
  PAN_VALIDATION: '/panvalidation1_api/validate',
  AADHAAR_OTP_REQUEST: '/NPCI/v1/otprequest',
  AADHAAR_EKYC_REQUEST: '/NPCI/v1/ekycrequest',
  DEPOSIT_ACCOUNT_INQUIRY: '/cbs/deposit/account/inquiry/v1',
  DEPOSIT_ACCOUNT_OPENING: '/cbs/deposit/account/opening/v1',
  AML_COLENDING_CHECK: '/CBS/aml/CoLendingCheck/v1',
  CHECK_NEGATIVE_LIST: '/checknegativelist1-api/v1/check',
  RISK_PROFILE: '/riskprofile1-api/v1/riskprofile',
  CREATE_CIF: '/cbs/createcif/json/v1',
  INQUIRE_CIF: '/cbs/inquire/ext/v2',
  VKYC_DATA: '/vcip-api/v1/data',
  VKYC_AUTH: '/vcip-api/v1/auth',
  VKYC_STATUS: '/vcip-api/v1/status',
  FETCH_INTEREST_RATE: '/cbs/fetch/interest/rate/v1',
  MODAL_DEPOSIT: '/cbs/modal/deposit/v1',
  LIEN_MARK_UNMARK: '/cbs/lien/mark-unmark/v1',
  DEDUPE_SERVICE: '/cbs/dedupeservice/simple/v1',
  AADHAAR_VAULT_STORE: '/aadhaarvault1/v1/store',
  AADHAAR_VAULT_RETRIEVE: '/aadhaarvault/v1/retrieve',
} as const;

export const IOB_PAN_STATUS = {
  VALID: 'Y', // Valid PAN
  INVALID: 'N', // Invalid PAN
  VALID_E: 'E', // Existing and Valid (alternative)
  DEACTIVATED: 'D', // Deactivated
  INOPERATIVE: 'I', // Inoperative
} as const;

// IOB Aadhaar Response Codes
export const IOB_AADHAAR_RESPONSE_CODES = {
  SUCCESS: '00',
  APPROVED: '00',
  DECLINED: '05',
  INVALID_OTP: '55',
  EXPIRED: '54',
  INVALID_XML: 'U5',
  AUTH_FAILED: 'K1',
} as const;

// IOB Channel IDs
export const IOB_CHANNEL_IDS = {
  COR: 'COR',
  ESB: 'ESB',
  CRD: 'CRD',
} as const;

// IOB AML Status
export const IOB_AML_STATUS = {
  NO_FLAGS: 'N', // No AML flags detected
  FLAGGED: 'Y', // AML flags detected
} as const;

// IOB Risk Levels
export const IOB_RISK_LEVELS = {
  LOW: 'LOW',
  MEDIUM: 'MEDIUM',
  HIGH: 'HIGH',
} as const;

// IOB Account Types
export const IOB_ACCOUNT_TYPES = {
  TDA: 'TDA', // Term Deposits
  RDP: 'RDP', // Reinvestment Deposit Plan
  RD: 'RD', // Recurring Deposit
  RDTAX: 'RDTAX', // Recurring Deposit Tax
} as const;

// IOB Transaction Types
export const IOB_TRANSACTION_TYPES = {
  CASH: 'C',
  TRANSFER: 'T',
  CLEARING: 'L',
} as const;

// IOB Success response codes for validation
export const IOB_SUCCESS_RESPONSE_CODES = ['1', '00', 'success', 'SUCCESS'];

// Error response codes that indicate rejection
export const IOB_REJECTED_RESPONSE_CODES = ['0', '05', 'F', 'failure', 'FAILURE'];

// Error response codes that indicate retry
export const IOB_RETRY_RESPONSE_CODES = ['99', '91'];

// IOB ESB Success Codes
export const IOB_ESB_SUCCESS_CODES = ['ESB-P-200'];

// IOB Individual Flag
export const IOB_INDIVIDUAL_FLAG = {
  YES: 'Y',
  NO: 'N',
} as const;

// IOB VKYC Status Codes
export const IOB_VKYC_STATUS = {
  PENDING: 'PENDING',
  IN_PROGRESS: 'IN_PROGRESS',
  COMPLETED: 'COMPLETED',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  EXPIRED: 'EXPIRED',
} as const;

// IOB VKYC Success Codes
export const IOB_VKYC_SUCCESS_CODES = ['200', '201', 'SUCCESS', 'success'];

// IOB Lien Types
export const IOB_LIEN_TYPES = {
  MARK: 'M',
  UNMARK: 'U',
} as const;

// IOB Deposit Types
export const IOB_DEPOSIT_TYPES = {
  CERTIFICATE_OF_DEPOSIT: 'C',
  NOTICE_DEPOSIT: 'N',
  OTHER_DEPOSITS: 'T',
  RECURRING_DEPOSIT: 'R',
  FLEXI_FIXED_DEPOSIT: 'F',
  POOL_DEPOSIT: 'P',
  MULTI_POOL_DEPOSIT: 'M',
  TOP_UP_DEPOSIT: 'U',
} as const;

// IOB Scheme Codes
export const IOB_SCHEME_CODES = {
  RDP: 'RDP', // Reinvestment Deposit Plan
  RD: 'RD', // Recurring Deposit
  RDTAX: 'RDTAX', // Recurring Deposit Tax
  TDA: 'TDA', // Term Deposit Account
} as const;

// IOB Dedupe Status
export const IOB_DEDUPE_STATUS = {
  SUCCESS: 'S',
  FAILURE: 'F',
  NO_MATCH: 'N',
} as const;

// IOB VKYC Response Codes
export const IOB_VKYC_RESPONSE_CODES = {
  SUCCESS: '00',
  FAILURE: '01',
} as const;

// ISG (In-Solutions Global) OAuth Token Scopes
export const ISG_TOKEN_SCOPES = {
  LOGIN: 'ISGCC',
  DEDUPE: 'ISGCC',
  CARD_SETUP: 'ISGCC',
} as const;

// ISG Token Endpoints (relative paths from documentation)
export const ISG_TOKEN_ENDPOINTS = {
  LOGIN: '/isg-credit-card-services-oauth/oauth2/token',
  DEDUPE: '/isg-credit-card-services-oauth/oauth2/token',
  CARD_SETUP: '/isg-credit-card-services-oauth/oauth2/token',
} as const;

// ISG API Endpoints
export const ISG_API_ENDPOINTS = {
  CREDIT_CARD_SERVICES: '/GeniusCBSCCService/creditcardservices/credilio/v1',
} as const;

export const IOB_CARD_MANAGEMENT_API_ENDPOINTS = {
  SESSION_CREATION: '/GeniusMobileCCService_IOB/createSession',
  PROD_SESSION_CREATION: '/GeniusMobileCCService/createSession',
} as const;

import { IobApiStepEnum } from 'Contracts/enums/Iob';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import { IobTokenStepEnum } from '../enum';

export const IobApiStepToMonitoringCodeMap: Record<IobApiStepEnum, MonitoringCode> = {
  [IobApiStepEnum.PAN_VALIDATION]: MonitoringCode.IOB_PAN_VALIDATION,
  [IobApiStepEnum.CBS_DEDUPE]: MonitoringCode.IOB_CBS_DEDUPE,
  [IobApiStepEnum.AML_COLENDING]: MonitoringCode.IOB_AML_COLENDING,
  [IobApiStepEnum.CHECK_NEGATIVE_LIST]: MonitoringCode.IOB_CHECK_NEGATIVE_LIST,
  [IobApiStepEnum.RISK_PROFILE]: MonitoringCode.IOB_RISK_PROFILE,
  [IobApiStepEnum.AADHAAR_VALIDATION_OTP]: MonitoringCode.IOB_AADHAAR_VALIDATION_OTP,
  [IobApiStepEnum.AADHAAR_VALIDATION_EKYC]: MonitoringCode.IOB_AADHAAR_VALIDATION_EKYC,
  [IobApiStepEnum.AADHAAR_VAULT_STORE]: MonitoringCode.IOB_AADHAAR_VAULT_STORE,
  [IobApiStepEnum.AADHAAR_VAULT_RETRIEVE]: MonitoringCode.IOB_AADHAAR_VAULT_RETRIEVE,
  [IobApiStepEnum.CREATE_CIF]: MonitoringCode.IOB_CREATE_CIF,
  [IobApiStepEnum.INQUIRE_CIF]: MonitoringCode.IOB_INQUIRE_CIF,
  [IobApiStepEnum.DEPOSIT_ACCOUNT_OPENING]: MonitoringCode.IOB_DEPOSIT_ACCOUNT_OPENING,
  [IobApiStepEnum.LIEN_MARK]: MonitoringCode.IOB_LIEN_MARK,
  [IobApiStepEnum.ISG_LOGIN]: MonitoringCode.IOB_ISG_LOGIN,
  [IobApiStepEnum.ISG_DEDUPE]: MonitoringCode.IOB_ISG_DEDUPE,
  [IobApiStepEnum.ISG_CARD_SETUP]: MonitoringCode.IOB_ISG_CARD_SETUP,
  [IobApiStepEnum.VKYC_DATA]: MonitoringCode.IOB_VKYC_DATA,
  [IobApiStepEnum.VKYC_AUTH]: MonitoringCode.IOB_VKYC_AUTH,
  [IobApiStepEnum.VKYC_STATUS]: MonitoringCode.IOB_VKYC_STATUS,
  [IobApiStepEnum.PENNY_DROP]: MonitoringCode.IOB_PENNY_DROP,
  [IobApiStepEnum.DEPOSIT_ACCOUNT_ENQUIRY]: MonitoringCode.IOB_DEPOSIT_ACCOUNT_ENQUIRY,
  [IobApiStepEnum.MODAL_DEPOSIT]: MonitoringCode.IOB_MODAL_DEPOSIT,
  [IobApiStepEnum.FETCH_INTEREST_RATE]: MonitoringCode.IOB_FETCH_INTEREST_RATE,
  [IobApiStepEnum.CARD_MGMT_SESSION_CREATION]: MonitoringCode.IOB_CARD_MGMT_SESSION_CREATION,
  [IobApiStepEnum.TRANSACTION_REQUERY]: MonitoringCode.IOB_TRANSACTION_REQUERY,
};

export const IobTokenStepToMonitoringCodeMap: Record<IobTokenStepEnum, MonitoringCode> = {
  [IobTokenStepEnum.PAN_VALIDATION_TOKEN]: MonitoringCode.IOB_PAN_VALIDATION_TOKEN,
  [IobTokenStepEnum.DEDUPE_TOKEN]: MonitoringCode.IOB_DEDUPE_TOKEN,
  [IobTokenStepEnum.AADHAAR_VALIDATION_OTP_TOKEN]: MonitoringCode.IOB_AADHAAR_VALIDATION_OTP_TOKEN,
  [IobTokenStepEnum.AADHAAR_VALIDATION_EKYC_TOKEN]: MonitoringCode.IOB_AADHAAR_VALIDATION_EKYC_TOKEN,
  [IobTokenStepEnum.BANK_ACCOUNT_VERIFICATION_TOKEN]: MonitoringCode.IOB_BANK_ACCOUNT_VERIFICATION_TOKEN,
  [IobTokenStepEnum.DEPOSIT_ACCOUNT_ENQUIRY_TOKEN]: MonitoringCode.IOB_DEPOSIT_ACCOUNT_ENQUIRY_TOKEN,
  [IobTokenStepEnum.DEPOSIT_ACCOUNT_OPENING_TOKEN]: MonitoringCode.IOB_DEPOSIT_ACCOUNT_OPENING_TOKEN,
  [IobTokenStepEnum.LIEN_MARK_UNMARK_TOKEN]: MonitoringCode.IOB_LIEN_MARK_UNMARK_TOKEN,
  [IobTokenStepEnum.VKYC_DATA_TOKEN]: MonitoringCode.IOB_VKYC_DATA_TOKEN,
  [IobTokenStepEnum.VKYC_AUTH_TOKEN]: MonitoringCode.IOB_VKYC_AUTH_TOKEN,
  [IobTokenStepEnum.VKYC_STATUS_TOKEN]: MonitoringCode.IOB_VKYC_STATUS_TOKEN,
  [IobTokenStepEnum.AML_COLENDING_TOKEN]: MonitoringCode.IOB_AML_COLENDING_TOKEN,
  [IobTokenStepEnum.CHECK_NEGATIVE_LIST_TOKEN]: MonitoringCode.IOB_CHECK_NEGATIVE_LIST_TOKEN,
  [IobTokenStepEnum.RISK_PROFILE_TOKEN]: MonitoringCode.IOB_RISK_PROFILE_TOKEN,
  [IobTokenStepEnum.CREATE_CIF_TOKEN]: MonitoringCode.IOB_CREATE_CIF_TOKEN,
  [IobTokenStepEnum.INQUIRE_CIF_TOKEN]: MonitoringCode.IOB_INQUIRE_CIF_TOKEN,
  [IobTokenStepEnum.FETCH_INTEREST_RATE_TOKEN]: MonitoringCode.IOB_FETCH_INTEREST_RATE_TOKEN,
  [IobTokenStepEnum.MODAL_DEPOSIT_TOKEN]: MonitoringCode.IOB_MODAL_DEPOSIT_TOKEN,
  [IobTokenStepEnum.AADHAAR_VAULT_STORE_TOKEN]: MonitoringCode.IOB_AADHAAR_VAULT_STORE_TOKEN,
  [IobTokenStepEnum.AADHAAR_VAULT_RETRIEVE_TOKEN]: MonitoringCode.IOB_AADHAAR_VAULT_RETRIEVE_TOKEN,
  [IobTokenStepEnum.ISG_LOGIN_TOKEN]: MonitoringCode.IOB_ISG_LOGIN_TOKEN,
  [IobTokenStepEnum.ISG_DEDUPE_TOKEN]: MonitoringCode.IOB_ISG_DEDUPE_TOKEN,
  [IobTokenStepEnum.ISG_CARD_SETUP_TOKEN]: MonitoringCode.IOB_ISG_CARD_SETUP_TOKEN,
};
