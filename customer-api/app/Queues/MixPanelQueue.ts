import { DateTime } from 'luxon';

import { BaseKafkaQueue } from './BaseKafkaQueue';
import MixPanelQueueLog from 'App/Models/MixPanelQueueLog';
import MixPanelService, { MixPanelQueuePayload, UploadStatusEnum } from 'App/Libraries/MixPanel';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import { SpenseWebookEventAttributeType } from 'Contracts/types/Spense';
import Utils from 'App/Utils/Utils';
import _ from 'lodash';
import { CustomerLeadSourceTypeEnum } from 'Contracts/enums/SbmSpense';
import { RegistrationScreenEnum } from 'Contracts/enums/CustomerRegistration';
import { CustomerDetailsCaptureTypeEnum, CustomerOnboardingJourneyTypeEnum } from 'Contracts/enums/Customer';
import { SpenseJourneyTypeEnum } from 'Contracts/enums/SpenseCommon';

export type MixPanelQueueOptions = {
  step: MixPanelEventsEnum;
  customerId?: number;
  eventName?: MixPanelEventsEnum | string;
  upiWebhookData?: Record<string, unknown>;
  mobile?: number;
  name?: string;
  resumeLink?: string;
  recommendedCardsList?: string;
  offeredRblCardVariants?: string;
  selectedRblCardVariant?: string;
  creditLimit?: number;
  webhookData?: Partial<SpenseWebookEventAttributeType>;
  webhookName?: string;
  email?: string;
  journeyType?: SpenseJourneyTypeEnum;
  sourceType?: CustomerLeadSourceTypeEnum;
  organizationName?: string;
  channelName?: string;
  assignedAdvisor?: string;
  advisorReassigned?: string;
  brandName?: string;
  voucherValue?: number;
  discount?: number;
  orderId?: string;
  productType?: string;
  amountPaid?: number;
  novioCoinsRedeemed?: number;
  paymentStatus?: string;
  transactionStatus?: string;
  transactionPaymentStatus?: string;
  novioCoinsBalance?: number;
  novioCoinsAvailableBalance?: number;
  novioNormalCoinsHold?: number;
  novioPromotionalCoinsHold?: number;
  novioNormalCoinsBalance?: number;
  novioPromotionalCoinsBalance?: number;
  novioNormalCoinsSpentTillDate?: number;
  novioPromotionalCoinsSpentTillDate?: number;
  promotionCoinsReceivedDate?: DateTime;
  isEligible?: string;
  ineligibilityReason?: string;
  existingBalance?: number;
  cardId?: string;
  userId?: string;
  coinsStatus?: string;
  creditDate?: string;
  expiryDate?: string;
  source?: string;
  creditStatus?: string;
  novioCoinsEligibleStatus?: string;
  novioCoinsPromotionalExpirationDate?: string;
  novioCoinsPromotionalExpirationCount?: number;
  novioCoinsTotalExpired?: number;
  sbmSimBinding?: {
    vmn?: string;
    hash?: string;
    deviceId?: string;
    simIdentifier?: string;
    callbackFrom?: string;
    callbackMessage?: string;
    serviceProvider?: string;
    errorMessage?: string;
  };
  dcbSimBinding?: {
    vmn?: string;
    hash?: string;
    deviceId?: string;
    simIdentifier?: string;
    callbackFrom?: string;
    callbackMessage?: string;
    serviceProvider?: string;
    errorMessage?: string;
  };
  timestamp?: DateTime | string;
  cardClosureInitiatedAt?: DateTime;
  creditScore?: number;
  planType?: string;
  newPlan?: string;
  amount?: number;
  oldPlan?: string;
  updateDate?: string;
  planExpired?: boolean;
  updatedScore?: number;
  scoreChange?: string;
  scoreChangeIncrease?: string;
  accountsWithAdverseRemarks?: number;
  overdue?: number;
  latePayment?: number;
  creditUsage?: number;
  creditEnquiries?: number;
  // autopay?: string;
  // frequency?: string;
  utmSource?: string;
  utmCampaign?: string;
  customerSbmTransactionLedgerId?: number;
  screenName?: RegistrationScreenEnum | string;
  onboardingJourneyType?: CustomerOnboardingJourneyTypeEnum | string;
  level?: string;
  timeframe?: string;
  valueBreached?: string;
  voucherId?: string;
  voucherName?: string;
  voucherTitle?: string;
  voucherType?: string;
  voucherBenefit?: string;
  benefitCode?: string;
  status?: boolean;
  deeplinkType?: string;
  yesEligible?: boolean;
  sbmEligible?: boolean;
  appliedForYesBank?: boolean;
  techStatus?: string;
  subStatus?: string;
  cardName?: string;
  lenderName?: string;
  oliveUpiEventData?: Record<string, unknown>;
  customerDetailsCaptureType?: CustomerDetailsCaptureTypeEnum | null;
  dcbCardVariant?: string;
  panValidationStatus?: string;
  failedReason?: string;
  pan?: string;
  dob?: string;
  retryCount?: number;
  apiStatus?: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  onArrivalWebhookData?: Record<string, any>;
  refereeId?: string;
  referralNumber?: number;
  campaignId?: number | string | null;
  totalReferralNumber?: number;
  referralAmount?: number;
  referralCoin?: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  response?: any;
  isVisaCustomer?: boolean;
  isSbmVisa2Rupay?: boolean;
  planId?: string;
  totalReferralCount?: number;
  totalReferralAmountEarned?: number;
  totalReferralCoinEarned?: number;
  totalRefereeAmountEarned?: number;
  totalRefereeCoinEarned?: number;
  customerLeadId?: number;
  customerType?: string;
  rejectReason?: string;
  lastApiCalled?: string;
  nextApiToCall?: string;
  fdAmount?: number;
  scenario?: string;
  cta?: string;
  bannerName?: string;

  iobJourneyType?: string;
  creditCardJourneyType?: string;
  vkycStatus?: string;
  reason?: string;
  description?: string;
  srNumber?: string;
  paymentFlow?: string;
  errorReason?: string;

  eventProperties?: Record<string, unknown>;
  eventData?: Record<string, unknown>;
  sbmHeadlessEventLogId?: string;
  sbmVersion?: string;
};

export type MixPanelQueueResponse = {
  uploadEvent?: UploadStatusEnum;
  uploadProfile?: UploadStatusEnum;
};

export type MixPanelQueuePayloadType = { mixPanelQueueLogId: number };

class MixPanelQueue extends BaseKafkaQueue<MixPanelQueuePayloadType> {
  public static readonly keysToRemove = [
    'mobile',
    'phone',
    'email',
    'name',
    'current_city',
    'permanent_city',
    'event_data_name',
    'agentUserName',
    'auditorUserName',
    'address',
    'dob',
  ];

  protected async storeError({ mixPanelQueueLogId }: MixPanelQueuePayloadType, error: string): Promise<void> {
    await MixPanelQueueLog.validateUpdate(mixPanelQueueLogId, {
      error: true,
      errorAt: DateTime.local(),
      errorDetails: error,
    });
  }

  public async send(options: MixPanelQueueOptions): Promise<void> {
    const mixPanelQueueLog = await MixPanelQueueLog.validateCreate({
      step: options.step,
      params: options,
      retryCount: 0,
    });
    try {
      await this.add({ mixPanelQueueLogId: mixPanelQueueLog.id });
    } catch (error) {
      this.storeError(
        { mixPanelQueueLogId: mixPanelQueueLog.id },
        Utils.collectionToString(error.messages || error.message || error),
      );
    }
  }

  public async retry({ mixPanelQueueLogId }: MixPanelQueuePayloadType): Promise<void> {
    try {
      await this.add({ mixPanelQueueLogId });
    } catch (error) {
      this.storeError({ mixPanelQueueLogId }, Utils.collectionToString(error.messages || error.message || error));
    }
  }

  public async process({ mixPanelQueueLogId }: MixPanelQueuePayloadType): Promise<boolean> {
    const mixpanelQueueLog = await MixPanelQueueLog.find(mixPanelQueueLogId);
    if (!mixpanelQueueLog) {
      return false;
    }
    try {
      let payload: Partial<MixPanelQueuePayload> | null;
      const response: Partial<MixPanelQueueResponse> = {};
      switch (mixpanelQueueLog.step) {
        case MixPanelEventsEnum.MP_RBL_NOVIO_ADDRESS_INFO_ENTERED:
        case MixPanelEventsEnum.MP_RBL_NOVIO_LANDING_PAGE_REACHED:
        case MixPanelEventsEnum.MP_RBL_NOVIO_CHECK_ELIGIBILITY_SUBMITTED:
        case MixPanelEventsEnum.MP_RBL_NOVIO_OTP_VERIFIED:
        case MixPanelEventsEnum.MP_RBL_NOVIO_PERSONAL_INFO_ENTERED:
          payload = await MixPanelService.handleRblNovioPayload(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.MP_RECOMMENDATION_PAGE_REACHED:
          payload = await MixPanelService.recommendationCardList(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.MP_RBL_NOVIO_ELIGIBLE_CASE_SCREEN:
          payload = await MixPanelService.offeredRblCardVariants(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.MP_RBL_NOVIO_VIEW_AND_APPLY:
        case MixPanelEventsEnum.MP_RBL_NOVIO_APPLY_NOW:
        case MixPanelEventsEnum.MP_RBL_NOVIO_PREMIER_WAITLIST:
        case MixPanelEventsEnum.MP_RBL_NOVIO_KYC_PENDING:
        case MixPanelEventsEnum.MP_RBL_NOVIO_V_KYC_MODE_SELECTED:
        case MixPanelEventsEnum.MP_RBL_NOVIO_KYC_DONE:
        case MixPanelEventsEnum.MP_RBL_NOVIO_KYC_IN_PROGRESS:
        case MixPanelEventsEnum.MP_RBL_NOVIO_V_KYC_RESCHEDULED:
        case MixPanelEventsEnum.MP_RBL_NOVIO_V_KYC_PENDING:
        case MixPanelEventsEnum.MP_RBL_NOVIO_CARD_ISSUED:
          payload = await MixPanelService.handleCardVariant(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.MP_SPENSE_WEBHOOK:
        case MixPanelEventsEnum.MP_SPENSE_WEBHOOK_RETRY:
          payload = await MixPanelService.handleSpenseWebhook(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.MP_DCB_SPENSE_WEBHOOK:
        case MixPanelEventsEnum.MP_DCB_SPENSE_WEBHOOK_RETRY:
          payload = await MixPanelService.handleDcbSpenseWebhook(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.IOB_WEBHOOK:
          payload = await MixPanelService.handleIobWebhook(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.MP_GOOGLE_EMAIL_CAPTURE:
        case MixPanelEventsEnum.MP_MANUAL_EMAIL_CAPTURE:
          payload = await MixPanelService.handleEmailCapture(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.MP_DCB_GOOGLE_EMAIL_CAPTURE:
        case MixPanelEventsEnum.MP_DCB_MANUAL_EMAIL_CAPTURE:
          payload = await MixPanelService.handleDcbEmailCapture(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.MP_ACCOUNT_CREATION_SUCCESS:
          payload = await MixPanelService.handleAccountCreationSuccess(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.MP_CUSTOMER_REGISTRATION_COMPLETE:
          payload = await MixPanelService.handleRegistrationComplete(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.WELCOME_OFFER_SELECTED:
        case MixPanelEventsEnum.WELCOME_OFFER_PARTNER_PAGE_VISITED:
          payload = await MixPanelService.handleSbmWelcomeOffers(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.WELCOME_OFFER_PAGE_VISITED:
          payload = await MixPanelService.handleSbmWelcomeOfferPageVisited(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.SBM_LEAD_SOURCE:
          payload = await MixPanelService.handleSbmCustomerLeadSource(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.DCB_SPENSE_LEAD_SOURCE:
          payload = await MixPanelService.handleDcbSpenseCustomerLeadSource(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.YES_BANK_LEAD_SOURCE:
          payload = await MixPanelService.handleYesBankCustomerLeadSource(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.IOB_LEAD_SOURCE:
          payload = await MixPanelService.handleIobCustomerLeadSource(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.SIM_BINDING_TRACKING:
          payload = await MixPanelService.handleSimBindingTracking(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.DCB_SPENSE_SIM_BINDING_TRACKING:
          payload = await MixPanelService.handleDcbSpenseSimBindingTracking(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.SBM_SMT_CARD_CLOSURE_WITHRAWAL_DONE:
        case MixPanelEventsEnum.SBM_SMT_CARD_CLOSURE_WITHRAWAL_FAILED:
          payload = await MixPanelService.handleSbmSmtCardClosureWithDrawal(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.SBM_CUSTOMER_UTM_PROPERTY:
          payload = await MixPanelService.handleSbmCustomeUtmProperty(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.SBM_TXN_DONE:
          payload = await MixPanelService.handleSbmCustomerTransactionUpdate(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.MP_NOVIO_COINS_REDEEMED:
          payload = await MixPanelService.handleNovioCoinsRedeemed(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.MP_NOVIO_COINS_PAYMENT_INITIATED:
          payload = await MixPanelService.handleNovioCoinsPaymentInitiate(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.MP_NOVIO_COINS_PAYMENT_STATUS:
          payload = await MixPanelService.handleNovioCoinsPaymentStatus(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.MP_NOVIO_COINS_BALANCE:
          payload = await MixPanelService.handleNovioCoinsBalance(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.MP_NOVIO_COINS_ELIGIBLE_STATUS:
          payload = await MixPanelService.handleNovioCoinsEligibleStatus(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.MP_NOVIO_COINS_PROMOTIONAL_EXPIRATION:
          payload = await MixPanelService.handleNovioCoinsPromotionalExpiration(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.MP_NOVIO_COINS_TOTAL_EXPIRED:
          payload = await MixPanelService.handleNovioCoinsTotalExpired(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.MP_NOVIO_SCORE_PAYMENT_SUCCESS:
          payload = await MixPanelService.handleNovioScorePaymentSuccess(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.MP_NOVIO_SCORE_PAYMENT_FAILED:
          payload = await MixPanelService.handleNsPaymentFailed(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.MP_NOVIO_SCORE_BUREAU_REFRESH:
          payload = await MixPanelService.handleNsBureauRefresh(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.MP_NOVIO_SCORE_PLAN_PURCHASE_SUCCESS:
          payload = await MixPanelService.handleNsPlanPurchaseSuccess(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.MP_NOVIO_SCORE_PI_VALIDATION:
          payload = await MixPanelService.handleNsPiValidation(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.ONBOARDING_CONTINUE:
        case MixPanelEventsEnum.ONBOARDING_OTP_SUBMIT:
          payload = await MixPanelService.handleCustomerOnboardingJourney(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.ONBOARDING_PI_SCREEN_VALIDATION:
          payload = await MixPanelService.handleOnboardingPiScreenValidation(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.SYSTEM_LIMIT_REACHED:
          payload = await MixPanelService.handleRewardsSystemLimitReached(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.YES_NOVIO_APPLICATION_STATUS:
          payload = await MixPanelService.handleYesNovioApplicationStatus(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.YES_ELIGIBLE:
        case MixPanelEventsEnum.SBM_ELIGIBLE:
        case MixPanelEventsEnum.BUREAU_CHECK:
          payload = await MixPanelService.handleEligibilityStatus(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.ORG_ATTRIBUTION_PROFILE_DATA:
          payload = await MixPanelService.handleOrganizationAttributionProfileData(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.SBM_ORG_ATTRIBUTION_REASSIGNMENT:
        case MixPanelEventsEnum.DCB_ORG_ATTRIBUTION_REASSIGNMENT:
        case MixPanelEventsEnum.YES_BANK_ORG_ATTRIBUTION_REASSIGNMENT:
        case MixPanelEventsEnum.IOB_ORG_ATTRIBUTION_REASSIGNMENT:
          payload = await MixPanelService.handleOrganizationAttributionReassignment(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.OLIVE_UPI_EVENT:
          payload = await MixPanelService.handleOliveUpiEvent(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.CUSTOMER_UPI_REGISTERED:
          payload = await MixPanelService.handleCustomerUpiRegistered(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.YES_JOURNEY_START:
          payload = await MixPanelService.handleYesJourneyStart(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.REFEREE_SUCCESS:
          payload = await MixPanelService.handleRefereeSuccess(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.REFERRAL_SUCCESS:
          payload = await MixPanelService.handleReferralSuccess(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.DCB_VARIANT_UPDATE:
          payload = await MixPanelService.handleDcbCardVariantUpdate(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.ON_ARRIVAL_USER_LOADED_FLIGHT:
        case MixPanelEventsEnum.ON_ARRIVAL_FLIGHT_SEARCHED:
        case MixPanelEventsEnum.ON_ARRIVAL_FLIGHT_SELECTED:
        case MixPanelEventsEnum.ON_ARRIVAL_FLIGHT_BOOKING_INITIATED:
        case MixPanelEventsEnum.ON_ARRIVAL_FLIGHT_PAYMENT_INITIATED:
        case MixPanelEventsEnum.ON_ARRIVAL_FLIGHT_PAYMENT_COMPLETED:
        case MixPanelEventsEnum.ON_ARRIVAL_FLIGHT_PAYMENT_FAILED:
        case MixPanelEventsEnum.ON_ARRIVAL_FLIGHT_PAYMENT_CANCELLED:
        case MixPanelEventsEnum.ON_ARRIVAL_FLIGHT_CONFIRMED:
        case MixPanelEventsEnum.ON_ARRIVAL_FLIGHT_BOOKING_SUCCESS:
        case MixPanelEventsEnum.ON_ARRIVAL_FLIGHT_BOOKING_FAILED:
        case MixPanelEventsEnum.ON_ARRIVAL_FLIGHT_BOOKING_CANCELLED:
        case MixPanelEventsEnum.ON_ARRIVAL_FLIGHT_RESCHEDULE_REQUESTED:
        case MixPanelEventsEnum.ON_ARRIVAL_FLIGHT_RESCHEDULED:
        case MixPanelEventsEnum.ON_ARRIVAL_FLIGHT_REFUND_INITIATED:
        case MixPanelEventsEnum.ON_ARRIVAL_FLIGHT_REFUND_SUCCESS:
        case MixPanelEventsEnum.ON_ARRIVAL_FLIGHT_REFUND_FAILED:
        case MixPanelEventsEnum.ON_ARRIVAL_TICKET_GENERATED:
          payload = await MixPanelService.handleOnArrivalWebhook(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.TRAVEL_PROMO_COINS_ELIGIBILITY_CHECK:
          payload = await MixPanelService.handleTravelPromoCoinsEligibilityCheck(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.TRAVEL_PROMO_COINS_CREDITED:
          payload = await MixPanelService.handleTravelPromoCoinsCredited(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.VISA2RUPAY_OUTSTANDING_API_PAYMENT_DONE:
          payload = await MixPanelService.handleVisa2RupayOutstandingApi(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.VISA2RUPAY_OUTSTANDING_API_PAYMENT_PENDING:
          payload = await MixPanelService.handleVisa2RupayOutstandingApi(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.VISA2RUPAY_JOURNEY_STARTED:
          payload = await MixPanelService.handleVisa2RupayJourneyStarted(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.AIRPAY_CHARGEBACK:
          payload = await MixPanelService.handleAirpayRefund(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.PAYU_CHARGEBACK:
          payload = await MixPanelService.handlePayuChargeBack(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.MONTHLY_REFEREE_PAYMENT_DISBURSED:
          payload = await MixPanelService.handleMonthlyRefereePaymentDisbursed(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.MONTHLY_REFERRAL_PAYMENT_DISBURSED:
          payload = await MixPanelService.handleMonthlyReferralPaymentDisbursed(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.MP_UPI_API_WEBHOOK:
          payload = await MixPanelService.handleUpiApiWebhook(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.CUSTOMER_UPI_STATUS:
          payload = await MixPanelService.handleOliveUpiEvent(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.LEAD_EXPIRED:
          payload = await MixPanelService.handleLeadExpired(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.IOB_API:
          payload = await MixPanelService.handleIobApiEvent(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.CUSTOMER_CARD_CLOSURE_RETENTION_SUCCESS:
          payload = await MixPanelService.handleUserRetentionSuccess(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.MP_SPEND_VOUCHER_ASSIGNED:
          payload = await MixPanelService.handleSpendVoucherAssigned(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.MP_SPEND_VOUCHER_CLAIMED:
          payload = await MixPanelService.handleSpendVoucherClaimed(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.YES_SIM_BINDING_SUCCESS:
          payload = await MixPanelService.handleYesSimBindingSuccess(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.YES_BANKING_CREDIT_CARD_ACTIVATE_VIRTUAL_SUCCESS:
        case MixPanelEventsEnum.YES_BANKING_CREDIT_CARD_ACTIVATE_MASTERCARD_SUCCESS:
        case MixPanelEventsEnum.YES_BANKING_CREDIT_CARD_ACTIVATE_RUPAY_SUCCESS:
          payload = await MixPanelService.handleYesBankingCreditCardActivateVirtualSuccess(mixpanelQueueLog.params);
          break;
        case MixPanelEventsEnum.SBM_HEADLESS_EVENT:
          payload = await MixPanelService.handleSbmHeadlessEvent(mixpanelQueueLog.params);
          break;
        default:
          throw new Error(`${mixpanelQueueLog.step} step is not in queue`);
      }
      if (payload?.eventData) {
        payload.eventData = this.filterData(payload.eventData as Record<string, unknown>);
        response.uploadEvent = await MixPanelService.uploadEvent({
          payload: payload.eventData,
          customerId: mixpanelQueueLog.params.customerId,
          step: mixpanelQueueLog.step,
        });
      }

      if (payload?.profileData) {
        const { distinctId, step, customerId } = payload.profileData;
        const profileData = this.filterData(payload.profileData?.profileData);

        response.uploadProfile = await MixPanelService.uploadProfile({ distinctId, step, customerId, profileData });
      }
      Object.assign(mixpanelQueueLog, {
        sent: true,
        sentAt: DateTime.local(),
        response: response,
        error: false,
      });
      await mixpanelQueueLog.save();
      return true;
    } catch (error) {
      await this.storeError({ mixPanelQueueLogId }, Utils.collectionToString(error.messages || error.message || error));
      return false;
    }
  }

  private filterData(eventData: Record<string, unknown>): Record<string, unknown> {
    const data: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(eventData)) {
      if (MixPanelQueue.keysToRemove.includes(key.toLowerCase())) {
        continue;
      }

      if (_.isPlainObject(value)) {
        data[key] = this.filterData(value as Record<string, unknown>);
      } else if (value && _.isArray(value)) {
        data[key] = value.map((item) => (_.isObject(item) ? this.filterData(item as Record<string, unknown>) : item));
      } else {
        data[key] = value;
      }
    }

    return data;
  }
}

export default new MixPanelQueue();
