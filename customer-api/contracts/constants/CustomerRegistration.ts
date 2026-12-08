import { RegistrationScreenEnum, RegistrationStatusEnum } from 'Contracts/enums/CustomerRegistration';

export const CustomerRegistrationScreenMappings = {
  [RegistrationStatusEnum.MOBILE_ENTERED_VERIFY_OTP]: RegistrationScreenEnum.CREDILIO_OTP_SCREEN,
  [RegistrationStatusEnum.OTP_VERIFIED_CUSTOMER_DASHBOARD]: RegistrationScreenEnum.CUSTOMER_DASHBOARD,
  [RegistrationStatusEnum.OTP_VERIFIED_POST_ONBOARDING_LOADER]:
    RegistrationScreenEnum.REGISTRATION_CONGRATULATIONS_SCREEN,
  [RegistrationStatusEnum.OTP_VERIFIED_CAPTURE_CUSTOMER_NAME]: RegistrationScreenEnum.ONBOARDING_NAME_SCREEN,
  [RegistrationStatusEnum.NAME_CAPTURED_CUSTOMER_DASHBOARD]: RegistrationScreenEnum.CUSTOMER_DASHBOARD,

  [RegistrationStatusEnum.OTP_VERIFIED_FETCH_PAN]: RegistrationScreenEnum.PAN_REGISTRATION_SCREEN,
  [RegistrationStatusEnum.PAN_ENTERED_FETCH_BUREAU]: RegistrationScreenEnum.PAN_REGISTRATION_SCREEN,

  [RegistrationStatusEnum.BUREAU_FLOW_CONFIRM_MASKED_MOBILE]: RegistrationScreenEnum.BUREAU_SELECT_MASK_MOBILE_SCREEN,

  [RegistrationStatusEnum.BUREAU_EXIST_VERIFY_OTP]: RegistrationScreenEnum.CREDILIO_OTP_SCREEN,
  [RegistrationStatusEnum.BUREAU_SUCCESS_CREDILIO_DASHBOARD]: RegistrationScreenEnum.CUSTOMER_DASHBOARD,
  [RegistrationStatusEnum.BUREAU_FAILED_CREDILIO_DASHBOARD]: RegistrationScreenEnum.CUSTOMER_DASHBOARD,

  [RegistrationStatusEnum.CUSTOMER_REGISTERED]: RegistrationScreenEnum.REGISTRATION_CONGRATULATIONS_SCREEN,
  [RegistrationStatusEnum.CUSTOMER_SUSPENDED]: RegistrationScreenEnum.CUSTOMER_SUSPENDED_SCREEN,

  [RegistrationStatusEnum.PAN_ENTERED_VERIFY_PRIMARY_CONTACT]: RegistrationScreenEnum.CONFIRM_PRIMARY_CONTACT_SCREEN,
  [RegistrationStatusEnum.PAN_ENTERED_PRIMARY_CONTACT_VERIFICATION_FAILED]:
    RegistrationScreenEnum.PRIMARY_CONTACT_VERIFICATION_EXHAUSTED_SCREEN,
};

export const CustomerRegistrationScreenMappingsV2 = {
  [RegistrationStatusEnum.MOBILE_ENTERED_VERIFY_OTP]: RegistrationScreenEnum.ONBOARDING_OTP_SCREEN,
  [RegistrationStatusEnum.OTP_VERIFIED_CUSTOMER_DASHBOARD]: RegistrationScreenEnum.CUSTOMER_DASHBOARD,
  [RegistrationStatusEnum.OTP_VERIFIED_CAPTURE_CUSTOMER_NAME]: RegistrationScreenEnum.ONBOARDING_NAME_SCREEN,
  [RegistrationStatusEnum.OTP_VERIFIED_POST_ONBOARDING_LOADER]:
    RegistrationScreenEnum.REGISTRATION_CONGRATULATIONS_SCREEN,
  [RegistrationStatusEnum.NAME_CAPTURED_CUSTOMER_DASHBOARD]: RegistrationScreenEnum.CUSTOMER_DASHBOARD,

  [RegistrationStatusEnum.OTP_VERIFIED_FETCH_PAN]: RegistrationScreenEnum.PAN_REGISTRATION_SCREEN,
  [RegistrationStatusEnum.PAN_ENTERED_FETCH_BUREAU]: RegistrationScreenEnum.PAN_REGISTRATION_SCREEN,

  [RegistrationStatusEnum.BUREAU_FLOW_CONFIRM_MASKED_MOBILE]: RegistrationScreenEnum.BUREAU_SELECT_MASK_MOBILE_SCREEN,

  [RegistrationStatusEnum.BUREAU_EXIST_VERIFY_OTP]: RegistrationScreenEnum.ONBOARDING_OTP_SCREEN,
  [RegistrationStatusEnum.BUREAU_SUCCESS_CREDILIO_DASHBOARD]: RegistrationScreenEnum.CUSTOMER_DASHBOARD,
  [RegistrationStatusEnum.BUREAU_FAILED_CREDILIO_DASHBOARD]: RegistrationScreenEnum.CUSTOMER_DASHBOARD,

  [RegistrationStatusEnum.CUSTOMER_REGISTERED]: RegistrationScreenEnum.REGISTRATION_CONGRATULATIONS_SCREEN,
  [RegistrationStatusEnum.CUSTOMER_SUSPENDED]: RegistrationScreenEnum.CUSTOMER_SUSPENDED_SCREEN,

  [RegistrationStatusEnum.PAN_ENTERED_VERIFY_PRIMARY_CONTACT]: RegistrationScreenEnum.CONFIRM_PRIMARY_CONTACT_SCREEN,
  [RegistrationStatusEnum.PAN_ENTERED_PRIMARY_CONTACT_VERIFICATION_FAILED]:
    RegistrationScreenEnum.PRIMARY_CONTACT_VERIFICATION_EXHAUSTED_SCREEN,
};

export const CREDIT_NOVIO_COINS_ON_REGISTRATION = true;
export const CREDIT_NOVIO_REGISTRATION_COINS = 1000;
