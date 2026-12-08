export enum BureauStatusEnum {
  BUREAU = 'BUREAU',
  NON_BUREAU = 'NON_BUREAU',
}

export enum BureauJourneyTypeEnum {
  BUREAU_REPORT_EXISTS = 'BUREAU_REPORT_EXISTS',
  BUREAU_FLOW = 'BUREAU_FLOW',
  BUREAU_FLOW_ERROR = 'BUREAU_FLOW_ERROR',
  DISCOVERY = 'DISCOVERY',
}

export enum BureauSourceEnum {
  CREDILIO = 'CREDILIO',
  NOVIO = 'NOVIO',
  BUREAU_SERVICE = 'BUREAU_SERVICE',
}

export enum AppPlatform {
  IOS = 'IOS',
  ANDROID = 'ANDROID',
}

export enum AdminRolesEnum {
  ADMIN = 'ADMIN',
  OPERATION = 'OPERATION',
  PRODUCT = 'PRODUCT',
  CALL_CENTER = 'CALL_CENTER',
  REPORT_ADMIN = 'REPORT_ADMIN',
  FINANCE = 'FINANCE',
  EXTERNAL_CALL_CENTER = 'EXTERNAL_CALL_CENTER',
}

export enum MaskedDataEnum {
  MOBILE = 'MOBILE',
  PAN = 'PAN',
  BIRTH_DATE = 'BIRTH_DATE',
  BUREAU_SCORE = 'BUREAU_SCORE',
}

export enum OnboardingCustomerBureauTypeEnum {
  EXISTING = 'EXISTING',
  MOBILE = 'MOBILE',
  PAN = 'PAN',
  NON_BUREAU = 'NON_BUREAU',
}

export enum FileTypeEnum {
  INVOICE = 'INVOICE',
}

export enum ResponseStatusEnum {
  SUCCESS = 'SUCCESS',
  FAILED = 'FAILED',
}

export enum RequestHeaderEnum {
  X_BINDING_SIGNATURE = 'x-binding-signature',
  X_APP_VERSION = 'x-app-version',
}

export enum BureauProviderEnum {
  EXPERIAN = 'EXPERIAN',
  CRIF = 'CRIF',
}

export const OliveUpiEventWhiteList = ['event_post_login_set_upi'];

export enum HttpMethodEnum {
  POST = 'POST',
  GET = 'GET',
  PUT = 'PUT',
  DELETE = 'DELETE',
}
