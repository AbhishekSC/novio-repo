import { DateTime } from 'luxon';

import { BaseKafkaQueue } from './BaseKafkaQueue';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import CleverTapService, { CleverTapQueuePayload, UploadStatusEnum } from 'App/Libraries/CleverTap';
import CleverTapQueueLog from 'App/Models/CleverTapQueueLog';
import { SpenseWebookEventAttributeType } from 'Contracts/types/Spense';
import {
  CustomerDetailsCaptureTypeEnum,
  CustomerOnboardingJourneyTypeEnum,
  CustomerScreenEnum,
  EmailSourceEnum,
} from 'Contracts/enums/Customer';
import { LenderEnum } from 'Contracts/enums/Lender';
import Utils from 'App/Utils/Utils';
import { CustomerLeadSourceTypeEnum } from 'Contracts/enums/SbmSpense';
import { SpenseJourneyTypeEnum } from 'Contracts/enums/SpenseCommon';

export type CleverTapQueueOptions = {
  step: CleverTapEventEnum;
  name?: string;
  customerId?: number;
  numberOfValuePackPurchased?: number;
  totalAmountOfValuePackPurchased?: number;
  webhookData?: Partial<SpenseWebookEventAttributeType>;
  upiWebhookData?: Record<string, unknown>;
  webhookName?: string;
  eventName?: CleverTapEventEnum | string;
  screen?: CustomerScreenEnum;
  title?: string;
  mobile?: number;
  resumeLink?: string;
  resumeDeepLink?: string;
  recommendedCardsList?: string;
  offeredRblCardVariants?: string;
  selectedRblCardVariant?: string;
  creditLimit?: number;
  screenName?: string;
  sectionName?: string;
  buttonName?: string;
  lenderName?: LenderEnum;
  customerLeadId?: number;
  email?: string;
  emailSource?: EmailSourceEnum;
  journeyType?: SpenseJourneyTypeEnum;
  sourceType?: CustomerLeadSourceTypeEnum;
  organizationName?: string;
  channelName?: string;
  onboardingJourneyType?: CustomerOnboardingJourneyTypeEnum | string;
  novioCoinsBalance?: number;
  novioNormalCoinsBalance?: number;
  novioPromotionalCoinsBalance?: number;
  novioNormalCoinsSpentTillDate?: number;
  novioNormalCoinsHold?: number;
  novioPromotionalCoinsHold?: number;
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
  novioCoinsAvailableBalance?: number;
  novioCoinsEligibleStatus?: string;
  novioCoinsPromotionalExpirationDate?: string;
  novioCoinsPromotionalExpirationCount?: number;
  novioCoinsTotalExpired?: number;
  timestamp?: DateTime;
  cardClosureInitiatedAt?: DateTime;
  creditScore?: number;
  planType?: string;
  newPlan?: string;
  oldPlan?: string;
  amount?: number;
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
  phoneNumber?: number;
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
  sbmLeadWebResumeUrl?: string;
  dcbLeadWebResumeUrl?: string;
  oliveUpiEventData?: Record<string, unknown>;
  customerDetailsCaptureType?: CustomerDetailsCaptureTypeEnum | null;
  dcbCardVariant?: string;
  panValidationStatus?: string;
  failedReason?: string;
  pan?: string;
  dob?: string;
  retryCount?: number;
  apiStatus?: string;
  assignedAdvisor?: string;
  advisorReassigned?: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  onArrivalWebhookData?: Record<string, any>;
  refereeId?: string;
  referralNumber?: number;
  totalReferralNumber?: number;
  campaignId?: number | string | null;
  referralAmount?: number;
  referralCoin?: number;
  response?: Record<string, unknown>;
  isVisaCustomer?: boolean;
  isSbmVisa2Rupay?: boolean;
  planId?: string;
  totalReferralCount?: number;
  totalReferralAmountEarned?: number;
  totalReferralCoinEarned?: number;
  totalRefereeAmountEarned?: number;
  totalRefereeCoinEarned?: number;
  customerType?: string;
  rejectReason?: string;
  lastApiCalled?: string;
  nextApiToCall?: string;
  fdAmount?: number;
  scenario?: string;
  cta?: string;
  bannerName?: string;
  amountSelected?: number;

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
};

export type CleverTapQueueResponse = {
  uploadProfile: UploadStatusEnum | undefined;
  uploadEvent: UploadStatusEnum | undefined;
};

export type CleverTapQueuePayloadType = { cleverTapQueueLogId: number };
class CleverTapQueue extends BaseKafkaQueue<CleverTapQueuePayloadType> {
  protected async storeError({ cleverTapQueueLogId }: CleverTapQueuePayloadType, error: string): Promise<void> {
    await CleverTapQueueLog.validateUpdate(cleverTapQueueLogId, {
      error: true,
      errorAt: DateTime.local(),
      errorDetails: error,
    });
  }

  public async send(options: CleverTapQueueOptions): Promise<void> {
    const cleverTapQueueLog = await CleverTapQueueLog.validateCreate({
      step: options.step,
      params: options,
      retryCount: 0,
    });
    try {
      await this.add({ cleverTapQueueLogId: cleverTapQueueLog.id });
    } catch (error) {
      Object.assign(cleverTapQueueLog, {
        error: true,
        errorAt: DateTime.local(),
        errorDetails: error,
      });
      await cleverTapQueueLog.save();
    }
  }

  public async retry({ cleverTapQueueLogId }: CleverTapQueuePayloadType): Promise<void> {
    try {
      await this.add({ cleverTapQueueLogId });
    } catch (error) {
      await CleverTapQueueLog.validateUpdate(cleverTapQueueLogId, {
        error: true,
        errorAt: DateTime.local(),
        errorDetails: error,
      });
    }
  }

  public async process({ cleverTapQueueLogId }: CleverTapQueuePayloadType): Promise<boolean> {
    const cleverTapQueueLog = await CleverTapQueueLog.find(cleverTapQueueLogId);
    if (!cleverTapQueueLog) {
      return false;
    }
    try {
      let payload: Partial<CleverTapQueuePayload> | undefined;
      const response: Partial<CleverTapQueueResponse> = {};
      switch (cleverTapQueueLog.step) {
        case CleverTapEventEnum.CT_VALUE_PACK_PAYMENT:
          payload = await CleverTapService.handleValuePackPayment(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.CT_PURCHASED_VALUE_PACKS:
          payload = await CleverTapService.handlePurchasedValuePacks(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.CT_CUSTOMER_REGISTRATION_COMPLETE:
          payload = await CleverTapService.customerRegistrationComplete(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.CT_NEED_ATTENTION:
          payload = await CleverTapService.handleNeedAttention(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.CT_PURCHASED_BRAND_PACK_DETAILS:
          payload = await CleverTapService.handlePurchasedBrandPack(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.CT_SPENSE_WEBHOOK:
        case CleverTapEventEnum.CT_SPENSE_WEBHOOK_RETRY:
          payload = await CleverTapService.handleSpenseWebhook(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.CT_DCB_SPENSE_WEBHOOK:
        case CleverTapEventEnum.CT_DCB_SPENSE_WEBHOOK_RETRY:
          payload = await CleverTapService.handleDcbSpenseWebhook(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.IOB_WEBHOOK:
          payload = await CleverTapService.handleIobWebhook(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.CT_BUTTON_CLICKED:
          payload = await CleverTapService.handleButtonClicked(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.CT_RBL_NOVIO_CHECK_ELIGIBILITY_SUBMITTED:
        case CleverTapEventEnum.CT_RBL_NOVIO_OTP_VERIFIED:
        case CleverTapEventEnum.CT_RBL_NOVIO_PI_INFO_ENTERED:
        case CleverTapEventEnum.CT_RBL_NOVIO_ADDRESS_INFO_ENTERED:
          payload = await CleverTapService.handleRblNovioPayload(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.CT_RECOMMENDATION_PAGE_REACHED:
          payload = await CleverTapService.handleRblNovioPayloadIncludesRecommendedCardList(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.CT_RBL_NOVIO_ELIGIBLE_CASE_SCREEN:
          payload = await CleverTapService.handleRblNovioPayloadIncludesOfferedCardVariantAndCreditLimit(
            cleverTapQueueLog.params,
          );
          break;
        case CleverTapEventEnum.CT_RBL_NOVIO_JOIN_PREMIER_WAITLIST:
        case CleverTapEventEnum.CT_RBL_NOVIO_APPLY_NOW:
        case CleverTapEventEnum.CT_RBL_NOVIO_KYC_PENDING:
        case CleverTapEventEnum.CT_RBL_NOVIO_VKYC_MODE_SELECTED:
        case CleverTapEventEnum.CT_RBL_NOVIO_KYC_DONE:
        case CleverTapEventEnum.CT_RBL_NOVIO_KYC_IN_PROGRESS:
        case CleverTapEventEnum.CT_RBL_NOVIO_VKYC_RESCHEDULED:
        case CleverTapEventEnum.CT_RBL_NOVIO_CARD_ISSUED:
          payload = await CleverTapService.handleRblNovioPayloadIncludesSelectedCardVariant(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.CT_VALUE_PACK_PAYMENT_STATUS_PG:
          payload = await CleverTapService.handleValuePackPaymentStatus(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.CT_VALUE_PACK_ASSIGNED_STATUS_PG:
          payload = await CleverTapService.handleValuePackAssignedStatus(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.CT_TODO_ACTION:
          payload = await CleverTapService.handleTodoActionClick(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.CT_GOOGLE_EMAIL_CAPTURE:
        case CleverTapEventEnum.CT_MANUAL_EMAIL_CAPTURE:
          payload = await CleverTapService.handleEmailCapture(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.CT_DCB_GOOGLE_EMAIL_CAPTURE:
        case CleverTapEventEnum.CT_DCB_MANUAL_EMAIL_CAPTURE:
          payload = await CleverTapService.handleDcbSpenseEmailCapture(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.APP_LOGIN:
          payload = await CleverTapService.handleAppLogin(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.CT_ACCOUNT_CREATION_SUCCESS:
          payload = await CleverTapService.handleAccountCreationSuccess(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.CT_BUREAU_UPDATE:
          payload = await CleverTapService.handleBureauUpdate(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.WELCOME_OFFER_SELECTED:
        case CleverTapEventEnum.WELCOME_OFFER_PARTNER_PAGE_VISITED:
          payload = await CleverTapService.handleSbmWelcomeOffers(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.WELCOME_OFFER_PAGE_VISITED:
          payload = await CleverTapService.handleSbmWelcomeOfferPageVisited(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.MIGRATE_SBM_USER_PROPERTY:
          payload = await CleverTapService.handleSbmCustomerUserPropertyMigration(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.SBM_LEAD_SOURCE:
          payload = await CleverTapService.handleSbmCustomerLeadSource(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.DCB_SPENSE_LEAD_SOURCE:
          payload = await CleverTapService.handleDcbSpenseCustomerLeadSource(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.YES_BANK_LEAD_SOURCE:
          payload = await CleverTapService.handleYesBankCustomerLeadSource(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.IOB_LEAD_SOURCE:
          payload = await CleverTapService.handleIobCustomerLeadSource(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.SBM_CUSTOMER_EMAIL:
          payload = await CleverTapService.handleSbmCustomerEmail(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.SBM_SMT_CARD_CLOSURE_WITHRAWAL_DONE:
        case CleverTapEventEnum.SBM_SMT_CARD_CLOSURE_WITHRAWAL_FAILED:
          payload = await CleverTapService.handleSbmSmtCardClosureWithDrawal(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.SBM_CUSTOMER_UTM_PROPERTY:
          payload = await CleverTapService.handleSbmCustomeUtmProperty(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.SBM_TXN_DONE:
          payload = await CleverTapService.handleSbmCustomerTransactionUpdate(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.CT_NOVIO_COINS_REDEEMED:
          payload = await CleverTapService.handleNovioCoinsRedeemed(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.CT_NOVIO_COINS_PAYMENT_INITIATED:
          payload = await CleverTapService.handleNovioCoinsPaymentInitiate(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.CT_NOVIO_COINS_PAYMENT_STATUS:
          payload = await CleverTapService.handleNovioCoinsPaymentStatus(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.CT_NOVIO_COINS_BALANCE:
          payload = await CleverTapService.handleNovioCoinsBalance(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.CT_NOVIO_COINS_ELIGIBLE_STATUS:
          payload = await CleverTapService.handleNovioCoinsEligibleStatus(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.CT_NOVIO_COINS_PROMOTIONAL_EXPIRATION:
          payload = await CleverTapService.handleNovioCoinsPromotionalExpiration(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.CT_NOVIO_SCORE_PAYMENT_SUCCESS:
          payload = await CleverTapService.handleNovioScorePaymentSuccess(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.CT_NOVIO_SCORE_PAYMENT_FAILED:
          payload = await CleverTapService.handleNsPaymentFailed(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.CT_NOVIO_SCORE_BUREAU_REFRESH:
          payload = await CleverTapService.handleNsBureauRefresh(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.CT_NOVIO_SCORE_PLAN_PURCHASE_SUCCESS:
          payload = await CleverTapService.handleNsPlanPurchaseSuccess(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.CT_NOVIO_COINS_TOTAL_EXPIRED:
          payload = await CleverTapService.handleNovioCoinsTotalExpired(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.ONBOARDING_OTP_SUBMIT:
        case CleverTapEventEnum.ONBOARDING_CONTINUE:
          payload = await CleverTapService.handleCustomerOnboardingJourney(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.ONBOARDING_PI_SCREEN_VALIDATION:
          payload = await CleverTapService.handleOnboardingPiScreenValidation(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.CT_NS_PI_VALIDATION:
          payload = await CleverTapService.handleNsPiValidation(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.SYSTEM_LIMIT_REACHED:
          payload = await CleverTapService.handleRewardsSystemLimitReached(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.YES_NOVIO_APPLICATION_STATUS:
          payload = await CleverTapService.handleYesNovioApplicationStatus(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.YES_ELIGIBLE:
        case CleverTapEventEnum.SBM_ELIGIBLE:
        case CleverTapEventEnum.BUREAU_CHECK:
          payload = await CleverTapService.handleEligibilityStatus(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.SBM_LEAD_WEB_RESUME_URL:
          payload = await CleverTapService.handleSbmLeadWebResumeUrl(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.DCB_LEAD_WEB_RESUME_URL:
          payload = await CleverTapService.handleDcbLeadWebResumeUrl(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.OLIVE_UPI_EVENT:
          payload = await CleverTapService.handleOliveUpiEvent(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.CUSTOMER_UPI_REGISTERED:
          payload = await CleverTapService.handleCustomerUpiRegistered(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.YES_JOURNEY_START:
          payload = await CleverTapService.handleYesJourneyStart(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.REFEREE_SUCCESS:
          payload = await CleverTapService.handleRefereeSuccess(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.REFERRAL_SUCCESS:
          payload = await CleverTapService.handleReferralSuccess(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.ORG_ATTRIBUTION_PROFILE_DATA:
          payload = await CleverTapService.handleOrganizationAttributionProfileData(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.SBM_ORG_ATTRIBUTION_REASSIGNMENT:
        case CleverTapEventEnum.DCB_ORG_ATTRIBUTION_REASSIGNMENT:
        case CleverTapEventEnum.YES_BANK_ORG_ATTRIBUTION_REASSIGNMENT:
        case CleverTapEventEnum.IOB_ORG_ATTRIBUTION_REASSIGNMENT:
          payload = await CleverTapService.handleOrganizationAttributionReassignment(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.DCB_VARIANT_UPDATE:
          payload = await CleverTapService.handleDcbCardVariantUpdate(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.ON_ARRIVAL_USER_LOADED_FLIGHT:
        case CleverTapEventEnum.ON_ARRIVAL_FLIGHT_SEARCHED:
        case CleverTapEventEnum.ON_ARRIVAL_FLIGHT_SELECTED:
        case CleverTapEventEnum.ON_ARRIVAL_FLIGHT_BOOKING_INITIATED:
        case CleverTapEventEnum.ON_ARRIVAL_FLIGHT_PAYMENT_INITIATED:
        case CleverTapEventEnum.ON_ARRIVAL_FLIGHT_PAYMENT_COMPLETED:
        case CleverTapEventEnum.ON_ARRIVAL_FLIGHT_PAYMENT_FAILED:
        case CleverTapEventEnum.ON_ARRIVAL_FLIGHT_PAYMENT_CANCELLED:
        case CleverTapEventEnum.ON_ARRIVAL_FLIGHT_CONFIRMED:
        case CleverTapEventEnum.ON_ARRIVAL_FLIGHT_BOOKING_SUCCESS:
        case CleverTapEventEnum.ON_ARRIVAL_FLIGHT_BOOKING_FAILED:
        case CleverTapEventEnum.ON_ARRIVAL_FLIGHT_BOOKING_CANCELLED:
        case CleverTapEventEnum.ON_ARRIVAL_FLIGHT_RESCHEDULE_REQUESTED:
        case CleverTapEventEnum.ON_ARRIVAL_FLIGHT_RESCHEDULED:
        case CleverTapEventEnum.ON_ARRIVAL_FLIGHT_REFUND_INITIATED:
        case CleverTapEventEnum.ON_ARRIVAL_FLIGHT_REFUND_SUCCESS:
        case CleverTapEventEnum.ON_ARRIVAL_FLIGHT_REFUND_FAILED:
        case CleverTapEventEnum.ON_ARRIVAL_TICKET_GENERATED:
          payload = await CleverTapService.handleOnArrivalWebhook(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.TRAVEL_PROMO_COINS_ELIGIBILITY_CHECK:
          payload = await CleverTapService.handleTravelPromoCoinsEligibilityCheck(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.TRAVEL_PROMO_COINS_CREDITED:
          payload = await CleverTapService.handleTravelPromoCoinsCredited(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.VISA2RUPAY_OUTSTANDING_API_PAYMENT_DONE:
          payload = await CleverTapService.handleVisa2RupayOutstandingApi(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.VISA2RUPAY_OUTSTANDING_API_PAYMENT_PENDING:
          payload = await CleverTapService.handleVisa2RupayOutstandingApi(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.VISA2RUPAY_JOURNEY_STARTED:
          payload = await CleverTapService.handleVisa2RupayJourneyStarted(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.AIRPAY_CHARGEBACK:
          payload = await CleverTapService.handleAirpayChargeBack(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.PAYU_CHARGEBACK:
          payload = await CleverTapService.handlePayuChargeBack(cleverTapQueueLog.params);
          break;

        case CleverTapEventEnum.MONTHLY_REFEREE_PAYMENT_DISBURSED:
          payload = await CleverTapService.handleMonthlyRefereePaymentDisbursed(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.MONTHLY_REFERRAL_PAYMENT_DISBURSED:
          payload = await CleverTapService.handleMonthlyReferralPaymentDisbursed(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.CT_UPI_API_WEBHOOK:
          payload = await CleverTapService.handleUpiApiWebhook(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.CUSTOMER_UPI_STATUS:
          payload = await CleverTapService.handleOliveUpiEvent(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.LEAD_EXPIRED:
          payload = await CleverTapService.handleLeadExpired(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.IOB_API:
          payload = await CleverTapService.handleIobApiEvent(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.CUSTOMER_CARD_CLOSURE_RETENTION_SUCCESS:
          payload = await CleverTapService.handleUserRetentionSuccess(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.CT_SPEND_VOUCHER_ASSIGNED:
          payload = await CleverTapService.handleSpendVoucherAssigned(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.CT_SPEND_VOUCHER_CLAIMED:
          payload = await CleverTapService.handleSpendVoucherClaimed(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.YES_SIM_BINDING_SUCCESS:
          payload = await CleverTapService.handleYesSimBindingSuccess(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.YES_BANKING_CREDIT_CARD_ACTIVATE_VIRTUAL_SUCCESS:
        case CleverTapEventEnum.YES_BANKING_CREDIT_CARD_ACTIVATE_MASTERCARD_SUCCESS:
        case CleverTapEventEnum.YES_BANKING_CREDIT_CARD_ACTIVATE_RUPAY_SUCCESS:
          payload = await CleverTapService.handleYesBankingCreditCardActivateVirtualSuccess(cleverTapQueueLog.params);
          break;
        case CleverTapEventEnum.SBM_HEADLESS_EVENT:
          payload = await CleverTapService.handleSbmHeadlessEvent(cleverTapQueueLog.params);
          break;
        default:
          throw new Error(`${cleverTapQueueLog.step} step is not in queue`);
      }

      if (payload?.profileData) {
        response.uploadProfile = await CleverTapService.uploadProfile(
          payload.profileData,
          cleverTapQueueLog.params?.customerId,
        );
      }
      if (payload?.eventData) {
        response.uploadEvent = await CleverTapService.uploadEvent(
          payload.eventData,
          cleverTapQueueLog.params?.timestamp ?? cleverTapQueueLog.createdAt,
          cleverTapQueueLog.params?.customerId,
        );
      }

      if ([response.uploadEvent, response.uploadProfile].includes(UploadStatusEnum.TECHNICAL_ERROR)) {
        throw new Error('Technical Error during Event / Profile upload');
      }
      Object.assign(cleverTapQueueLog, {
        sent: true,
        sentAt: DateTime.local(),
        response: response,
        error: false,
      });
      await cleverTapQueueLog.save();
      return true;
    } catch (error) {
      await this.storeError(
        { cleverTapQueueLogId },
        Utils.collectionToString(error.messages || error.message || error),
      );
      return false;
    }
  }
}

export default new CleverTapQueue();
