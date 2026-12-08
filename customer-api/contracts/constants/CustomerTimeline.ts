import { RegistrationStatusEnum, TimelineStatusEnum } from 'Contracts/enums/CustomerRegistration';
import {
  CustomerTimelineStatusTitleEnum,
  CustomerTimelineStatusTitleSubTitleEnum,
} from 'Contracts/enums/CustomerTimeline';

export const CustomerTimelineStatusMapping: Record<
  RegistrationStatusEnum | TimelineStatusEnum,
  CustomerTimelineStatusTitleEnum
> = {
  [RegistrationStatusEnum.MOBILE_ENTERED_VERIFY_OTP]: CustomerTimelineStatusTitleEnum.MOBILE_ENTERED_VERIFY_OTP,
  [RegistrationStatusEnum.OTP_VERIFIED_CUSTOMER_DASHBOARD]:
    CustomerTimelineStatusTitleEnum.OTP_VERIFIED_CUSTOMER_DASHBOARD,
  [RegistrationStatusEnum.OTP_VERIFIED_CAPTURE_CUSTOMER_NAME]:
    CustomerTimelineStatusTitleEnum.OTP_VERIFIED_CAPTURE_CUSTOMER_NAME,
  [RegistrationStatusEnum.NAME_CAPTURED_CUSTOMER_DASHBOARD]:
    CustomerTimelineStatusTitleEnum.NAME_CAPTURED_CUSTOMER_DASHBOARD,
  [RegistrationStatusEnum.OTP_VERIFIED_FETCH_PAN]: CustomerTimelineStatusTitleEnum.OTP_VERIFIED_FETCH_PAN,
  [RegistrationStatusEnum.PAN_ENTERED_FETCH_BUREAU]: CustomerTimelineStatusTitleEnum.PAN_ENTERED_FETCH_BUREAU,
  [RegistrationStatusEnum.BUREAU_FLOW_CONFIRM_MASKED_MOBILE]:
    CustomerTimelineStatusTitleEnum.BUREAU_FLOW_CONFIRM_MASKED_MOBILE,
  [RegistrationStatusEnum.BUREAU_EXIST_VERIFY_OTP]: CustomerTimelineStatusTitleEnum.BUREAU_EXIST_VERIFY_OTP,
  [RegistrationStatusEnum.BUREAU_SUCCESS_CREDILIO_DASHBOARD]:
    CustomerTimelineStatusTitleEnum.BUREAU_SUCCESS_CREDILIO_DASHBOARD,
  [RegistrationStatusEnum.BUREAU_FAILED_CREDILIO_DASHBOARD]:
    CustomerTimelineStatusTitleEnum.BUREAU_FAILED_CREDILIO_DASHBOARD,
  [RegistrationStatusEnum.CUSTOMER_REGISTERED]: CustomerTimelineStatusTitleEnum.CUSTOMER_REGISTERED,
  [RegistrationStatusEnum.CUSTOMER_SUSPENDED]: CustomerTimelineStatusTitleEnum.CUSTOMER_SUSPENDED,
  [RegistrationStatusEnum.PAN_ENTERED_VERIFY_PRIMARY_CONTACT]:
    CustomerTimelineStatusTitleEnum.PAN_ENTERED_VERIFY_PRIMARY_CONTACT,
  [RegistrationStatusEnum.PAN_ENTERED_PRIMARY_CONTACT_VERIFICATION_FAILED]:
    CustomerTimelineStatusTitleEnum.PAN_ENTERED_PRIMARY_CONTACT_VERIFICATION_FAILED,

  [TimelineStatusEnum.LEAD_CREATED]: CustomerTimelineStatusTitleEnum.LEAD_CREATED,
  [TimelineStatusEnum.VALUE_PACK_TRANSACTION_INITIATED]:
    CustomerTimelineStatusTitleEnum.VALUE_PACK_TRANSACTION_INITIATED,
  [TimelineStatusEnum.UTM_LEAD_CREATED]: CustomerTimelineStatusTitleEnum.UTM_LEAD_CREATED,
  [TimelineStatusEnum.CREDIT_CARD_RECOMMENDATION]: CustomerTimelineStatusTitleEnum.CREDIT_CARD_RECOMMENDATION,
  [TimelineStatusEnum.CREDIT_CARD_ADDED]: CustomerTimelineStatusTitleEnum.CREDIT_CARD_LENDER_ADDED,
  [TimelineStatusEnum.CREDIT_CARD_VARIANT_UPDATED]: CustomerTimelineStatusTitleEnum.CREDIT_CARD_VARIANT_UPDATED,
  [TimelineStatusEnum.CREDIT_CARD_NETWORK_UPDATED]: CustomerTimelineStatusTitleEnum.CREDIT_CARD_NETWORK_UPDATED,
  [TimelineStatusEnum.CREDIT_CARD_REMOVED]: CustomerTimelineStatusTitleEnum.CREDIT_CARD_REMOVED,
  [TimelineStatusEnum.CREDIT_CARDS_FETCHED]: CustomerTimelineStatusTitleEnum.CREDIT_CARDS_FETCHED,
  [TimelineStatusEnum.VALUE_PACKS_FETCHED]: CustomerTimelineStatusTitleEnum.VALUE_PACKS_FETCHED,
  [TimelineStatusEnum.VALUE_PACK_PURCHASED_LIST]: CustomerTimelineStatusTitleEnum.VALUE_PACK_PURCHASED_LIST,
  [TimelineStatusEnum.VALUE_PACK_DETAILS]: CustomerTimelineStatusTitleEnum.VALUE_PACK_DETAILS,
  [TimelineStatusEnum.VALUE_PACK_PURCHASED]: CustomerTimelineStatusTitleEnum.VALUE_PACK_PURCHASED,
  [TimelineStatusEnum.SBM_LEAD_CREATED]: CustomerTimelineStatusTitleEnum.SBM_LEAD_CREATED,
  [TimelineStatusEnum.REWARD_TRANSACTION_INITIATED]: CustomerTimelineStatusTitleEnum.REWARD_INITIATE_TRANSACTION,
  [TimelineStatusEnum.REWARD_PURCHASED]: CustomerTimelineStatusTitleEnum.REWARD_PURCHASED,
  [TimelineStatusEnum.REWARD_FETCHED]: CustomerTimelineStatusTitleEnum.REWARD_FETCHED,
  [TimelineStatusEnum.REWARD_PURCHASED_LIST]: CustomerTimelineStatusTitleEnum.REWARD_PURCHASED_LIST,
  [TimelineStatusEnum.REWARD_DETAILS]: CustomerTimelineStatusTitleEnum.REWARD_DETAILS,
  [RegistrationStatusEnum.OTP_VERIFIED_POST_ONBOARDING_LOADER]:
    CustomerTimelineStatusTitleEnum.OTP_VERIFIED_POST_ONBOARDING_LOADER,
  [TimelineStatusEnum.NOVIO_SCORE_PLAN_TRANSACTION_INITIATED]:
    CustomerTimelineStatusTitleEnum.NOVIO_SCORE_PLAN_TRANSACTION_INITIATED,
};

export const CustomerTimelineTitleSubtitleMapping: Record<string, CustomerTimelineStatusTitleSubTitleEnum> = {
  [CustomerTimelineStatusTitleEnum.MOBILE_ENTERED_VERIFY_OTP]:
    CustomerTimelineStatusTitleSubTitleEnum.MOBILE_ENTERED_VERIFY_OTP,
  [CustomerTimelineStatusTitleEnum.OTP_VERIFIED_CUSTOMER_DASHBOARD]:
    CustomerTimelineStatusTitleSubTitleEnum.OTP_VERIFIED_CUSTOMER_DASHBOARD,
  [CustomerTimelineStatusTitleEnum.OTP_VERIFIED_FETCH_PAN]:
    CustomerTimelineStatusTitleSubTitleEnum.OTP_VERIFIED_FETCH_PAN,
  [CustomerTimelineStatusTitleEnum.PAN_ENTERED_FETCH_BUREAU]:
    CustomerTimelineStatusTitleSubTitleEnum.PAN_ENTERED_FETCH_BUREAU,
  [CustomerTimelineStatusTitleEnum.BUREAU_FLOW_CONFIRM_MASKED_MOBILE]:
    CustomerTimelineStatusTitleSubTitleEnum.BUREAU_FLOW_CONFIRM_MASKED_MOBILE,
  [CustomerTimelineStatusTitleEnum.BUREAU_EXIST_VERIFY_OTP]:
    CustomerTimelineStatusTitleSubTitleEnum.BUREAU_EXIST_VERIFY_OTP,
  [CustomerTimelineStatusTitleEnum.BUREAU_FAILED_CREDILIO_DASHBOARD]:
    CustomerTimelineStatusTitleSubTitleEnum.BUREAU_FAILED_CREDILIO_DASHBOARD,
  [CustomerTimelineStatusTitleEnum.CUSTOMER_REGISTERED]: CustomerTimelineStatusTitleSubTitleEnum.CUSTOMER_REGISTERED,
  [CustomerTimelineStatusTitleEnum.CUSTOMER_SUSPENDED]: CustomerTimelineStatusTitleSubTitleEnum.CUSTOMER_SUSPENDED,
  [CustomerTimelineStatusTitleEnum.PAN_ENTERED_VERIFY_PRIMARY_CONTACT]:
    CustomerTimelineStatusTitleSubTitleEnum.PAN_ENTERED_VERIFY_PRIMARY_CONTACT,
  [CustomerTimelineStatusTitleEnum.PAN_ENTERED_PRIMARY_CONTACT_VERIFICATION_FAILED]:
    CustomerTimelineStatusTitleSubTitleEnum.PAN_ENTERED_PRIMARY_CONTACT_VERIFICATION_FAILED,

  [TimelineStatusEnum.UTM_LEAD_CREATED]: CustomerTimelineStatusTitleSubTitleEnum.UTM_LEAD_CREATED,
  [TimelineStatusEnum.VALUE_PACKS_FETCHED]: CustomerTimelineStatusTitleSubTitleEnum.VALUE_PACKS_FETCHED,
  [TimelineStatusEnum.VALUE_PACK_TRANSACTION_INITIATED]:
    CustomerTimelineStatusTitleSubTitleEnum.VALUE_PACK_TRANSACTION_INITIATED,
  [TimelineStatusEnum.VALUE_PACK_PURCHASED_LIST]: CustomerTimelineStatusTitleSubTitleEnum.VALUE_PACK_PURCHASED_LIST,
  [TimelineStatusEnum.VALUE_PACK_DETAILS]: CustomerTimelineStatusTitleSubTitleEnum.VALUE_PACK_DETAILS,
  [TimelineStatusEnum.VALUE_PACK_PURCHASED]: CustomerTimelineStatusTitleSubTitleEnum.VALUE_PACK_PURCHASED,
  [TimelineStatusEnum.REWARD_DETAILS]: CustomerTimelineStatusTitleSubTitleEnum.REWARD_DETAILS,
  [TimelineStatusEnum.REWARD_FETCHED]: CustomerTimelineStatusTitleSubTitleEnum.REWARD_FETCHED,
};
