import Event from '@ioc:Adonis/Core/Event';
import {
  CleverTapNeedAttentionPayloadType,
  CleverTapValuePackStatusPayloadType,
  EmailCapturePayloadType,
  RegistrationSuccessOptions,
} from 'App/Libraries/CleverTap';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import { UpdateProfileDataPayloadType } from 'App/Libraries/CleverTapSbm/uploadProfile';
import {
  PurchasedBrandPackDetailsPayloadType,
  SingularValuePackPaymentStatusPayloadType,
} from 'App/Libraries/Singular';
import { FirebaseAnalyticsQueueOptions } from 'App/Queues/FirebaseAnalyticsQueue';
import { SingularQueueOptions } from 'App/Queues/SingularQueue';
import { AppsFlyerQueueOptions } from 'App/Queues/AppsFlyerQueue';
import { CustomerDetailsCaptureTypeEnum } from 'Contracts/enums/Customer';
import { SpenseWebookEventAttributeType } from 'Contracts/types/Spense';
import { RewardsSummaryStatusEnum, RewardsSummaryTypeEnum } from 'Contracts/enums/Rewards';
import { DateTime } from 'luxon';

type CustomerLoginEventOptions = {
  mobile: number;
  otp: number;
};

type CustomerLoginExpiry = {
  mobileId: number;
};

type AppsFlyerSpenseJourneyOptions = {
  customerId: number;
  name: string;
  webhookData?: Partial<SpenseWebookEventAttributeType>;
};

type CustomerAppLoginEventOptions = {
  customerId: number;
};

type CustomerBureauReportEventOptions = {
  customerId: number;
  isRefresh: boolean;
};

type CustomerBureauUpdateEventOptions = {
  customerId: number;
};

type CustomerOnboardingJourneyEventOptions = {
  customerId: number;
  screenName: string;
  onboardingJourneyType?: string;
  customerDetailsCaptureType?: CustomerDetailsCaptureTypeEnum | null;
};

type CustomerCreateMilestoneEventOption = {
  customerId: number;
};

type RewardsSystemLimitReached = {
  customerId: number;
  level: string;
  timeframe: string;
  valueBreached: string;
  voucherId: string;
  voucherName: string;
};

type CustomerYesEligibilityCheckEventOption = {
  customerId: number;
};

type CustomerEligibilityStatus = {
  status: boolean;
  step: CleverTapEventEnum;
  customerId: number;
  deeplinkType: string;
  yesEligible?: boolean;
  sbmEligible?: boolean;
};

type CustomerVoucherInitiateEventOption = {
  customerId: number;
  status?: RewardsSummaryStatusEnum;
  type: RewardsSummaryTypeEnum;
  createdAt: DateTime;
};

type RegistrationCompletedEventOption = RegistrationSuccessOptions;

declare module '@ioc:Adonis/Core/Event' {
  interface EventsList {
    'customer:registration_otp': CustomerLoginEventOptions;
    'clevertap:value_pack_payment_status': CleverTapValuePackStatusPayloadType;
    'clevertap:need_attention': CleverTapNeedAttentionPayloadType;
    'singular:purchased_brand_pack_details': PurchasedBrandPackDetailsPayloadType;
    'clevertap:purchased_brand_pack_details': PurchasedBrandPackDetailsPayloadType;
    'singular:value_pack_payment_status': SingularValuePackPaymentStatusPayloadType;
    'customer:login_expiry': CustomerLoginExpiry;
    'clevertap:update_customer_profile': UpdateProfileDataPayloadType;
    'singular:sbm_journey_started': AppsFlyerSpenseJourneyOptions;
    'apps_flyer:sbm_journey_started': AppsFlyerSpenseJourneyOptions;
    'singular:dcb_spense_journey_started': AppsFlyerSpenseJourneyOptions;
    'apps_flyer:dcb_spense_journey_started': AppsFlyerSpenseJourneyOptions;
    'clevertap:registration_completed': RegistrationCompletedEventOption;
    'singular:registration_completed': RegistrationCompletedEventOption;
    'apps_flyer:registration_completed': RegistrationCompletedEventOption;
    'clevertap:value_pack_payment_status_pg': CleverTapValuePackStatusPayloadType;
    'clevertap:value_pack_assigned_status_pg': CleverTapValuePackStatusPayloadType;
    'clevertap:email_capture': EmailCapturePayloadType;
    'clevertap:dcb_email_capture': EmailCapturePayloadType;
    'mixpanel:email_capture': EmailCapturePayloadType;
    'mixpanel:dcb_email_capture': EmailCapturePayloadType;
    'clevertap:app_login': CustomerAppLoginEventOptions;
    'customer:fetch_bureau_report': CustomerBureauReportEventOptions;
    'mixpanel:registration_completed': RegistrationCompletedEventOption;
    'clevertap:bureau_update': CustomerBureauUpdateEventOptions;
    'clevertap:onboarding_otp_submit': CustomerOnboardingJourneyEventOptions;
    'clevertap:onbording_continue': CustomerOnboardingJourneyEventOptions;
    'mixpanel:onboarding_otp_submit': CustomerOnboardingJourneyEventOptions;
    'mixpanel:onbording_continue': CustomerOnboardingJourneyEventOptions;
    'singular:onboarding_otp_submit': CustomerOnboardingJourneyEventOptions;
    'apps_flyer:onboarding_otp_submit': CustomerOnboardingJourneyEventOptions;
    'singular:onbording_continue': CustomerOnboardingJourneyEventOptions;
    'customer:create_milestone': CustomerCreateMilestoneEventOption;
    'mixpanel:system-limit-reached': RewardsSystemLimitReached;
    'customer:yes_eligibility_check': CustomerYesEligibilityCheckEventOption;
    'clevertap:eligibility_status': CustomerEligibilityStatus;
    'singular:eligibility_status': SingularQueueOptions;
    'firebase:sbm_journey_started': FirebaseAnalyticsQueueOptions;
    'firebase:dcb_spense_journey_started': FirebaseAnalyticsQueueOptions;
    'firebase:registration_completed': RegistrationCompletedEventOption;
    'firebase:onboarding_otp_submit': CustomerOnboardingJourneyEventOptions;
    'appsflyer:iob_api_event': AppsFlyerQueueOptions;
    'customer:rewards_summary_events': CustomerVoucherInitiateEventOption;
  }
}

Event.on('customer:registration_otp', 'CustomerListener.handleCustomerRegistrationOtp');
Event.on('clevertap:value_pack_payment_status', 'CleverTapListener.handleValuePackPayment');
Event.on('clevertap:need_attention', 'CleverTapListener.handleNeedAttention');
Event.on('singular:purchased_brand_pack_details', 'SingularListener.handlePurchasedBrandPack');
Event.on('clevertap:purchased_brand_pack_details', 'CleverTapListener.handlePurchasedBrandPack');
Event.on('singular:value_pack_payment_status', 'SingularListener.handleValuePackPayment');
Event.on('customer:login_expiry', 'CustomerLoginListener.handleLoginExpiry');
Event.on('clevertap:update_customer_profile', 'CleverTapListener.handleUpdateCustomerProfile');
Event.on('singular:sbm_journey_started', 'SingularListener.handleSbmJourneyStarted');
Event.on('apps_flyer:sbm_journey_started', 'AppsFlyerListener.handleSbmJourneyStarted');
Event.on('singular:dcb_spense_journey_started', 'SingularListener.handleDcbSpenseJourneyStarted');
Event.on('apps_flyer:dcb_spense_journey_started', 'AppsFlyerListener.handleDcbSpenseJourneyStarted');
Event.on('clevertap:registration_completed', 'CleverTapListener.customerRegistrationComplete');
Event.on('singular:registration_completed', 'SingularListener.customerRegistrationComplete');
Event.on('apps_flyer:registration_completed', 'AppsFlyerListener.customerRegistrationComplete');
Event.on('clevertap:value_pack_payment_status_pg', 'CleverTapListener.handleValuePackPaymentStatus');
Event.on('clevertap:value_pack_assigned_status_pg', 'CleverTapListener.handleValuePackAssignedStatus');
Event.on('clevertap:email_capture', 'CleverTapListener.handleEmailCapture');
Event.on('clevertap:dcb_email_capture', 'CleverTapListener.handleDcbSpenseEmailCapture');
Event.on('mixpanel:email_capture', 'MixPanelListener.handleEmailCapture');
Event.on('mixpanel:dcb_email_capture', 'MixPanelListener.handleDcbSpenseEmailCapture');
Event.on('clevertap:app_login', 'CleverTapListener.handleAppLogin');
Event.on('customer:fetch_bureau_report', 'CustomerListener.handleFetchBureauReport');
Event.on('mixpanel:registration_completed', 'MixPanelListener.customerRegistrationComplete');
Event.on('clevertap:bureau_update', 'CleverTapListener.handleBureauUpdate');
Event.on('clevertap:onboarding_otp_submit', 'CleverTapListener.handleOnboardingJourneySubmitOtp');
Event.on('clevertap:onbording_continue', 'CleverTapListener.handleOnboardingJourneyStoreName');
Event.on('mixpanel:onboarding_otp_submit', 'MixPanelListener.handleOnboardingJourneySubmitOtp');
Event.on('mixpanel:onbording_continue', 'MixPanelListener.handleOnboardingJourneyStoreName');
Event.on('singular:onboarding_otp_submit', 'SingularListener.handleOnboardingJourneySubmitOtp');
Event.on('apps_flyer:onboarding_otp_submit', 'AppsFlyerListener.handleOnboardingJourneySubmitOtp');
Event.on('singular:onbording_continue', 'SingularListener.handleOnboardingJourneyStoreName');
Event.on('customer:create_milestone', 'CustomerListener.handleCustomerMilestoneCreation');
Event.on('mixpanel:system-limit-reached', 'MixPanelListener.handleRewardsSystemLimitReached');
Event.on('customer:yes_eligibility_check', 'CustomerListener.handleCustomerYesEligibilityCheck');
Event.on('clevertap:eligibility_status', 'CleverTapListener.handleEligibilityStatus');
Event.on('singular:eligibility_status', 'SingularListener.handleEligibilityStatus');
Event.on('firebase:sbm_journey_started', 'FirebaseAnalyticsListener.handleSbmJourneyStarted');
Event.on('firebase:dcb_spense_journey_started', 'FirebaseAnalyticsListener.handleDcbSpenseJourneyStarted');
Event.on('firebase:registration_completed', 'FirebaseAnalyticsListener.customerRegistrationComplete');
Event.on('firebase:onboarding_otp_submit', 'FirebaseAnalyticsListener.handleOnboardingJourneySubmitOtp');
Event.on('appsflyer:iob_api_event', 'AppsFlyerListener.handleIobApiEvent');
Event.on('customer:rewards_summary_events', 'CustomerListener.handleRewardsSummaryEvents');
