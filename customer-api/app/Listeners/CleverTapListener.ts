import { EventsList } from '@ioc:Adonis/Core/Event';

import { CleverTapEventEnum, CleverTapWebhookEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import { CleverTapSbmEventEnum } from 'App/Libraries/CleverTapSbm/contract/enums';
import CleverTapQueue from 'App/Queues/CleverTapQueue';
import CleverTapSbmQueue from 'App/Queues/CleverTapSbmQueue';
import CleverTapWebhookQueue from 'App/Queues/CleverTapWebhookQueue';
import { CleverTapTitleOptionsEnum } from 'Contracts/enums/clevertap';
import { EmailSourceEnum } from 'Contracts/enums/Customer';

export default class CleverTapListener {
  public async handleValuePackPayment(options: EventsList['clevertap:value_pack_payment_status']): Promise<void> {
    await CleverTapQueue.send({ ...options, step: CleverTapEventEnum.CT_VALUE_PACK_PAYMENT });
  }

  public async handleNeedAttention(options: EventsList['clevertap:need_attention']): Promise<void> {
    await CleverTapQueue.send({ ...options, step: CleverTapEventEnum.CT_NEED_ATTENTION });
  }

  public async handlePurchasedBrandPack(options: EventsList['clevertap:purchased_brand_pack_details']): Promise<void> {
    await CleverTapQueue.send({ ...options, step: CleverTapEventEnum.CT_PURCHASED_BRAND_PACK_DETAILS });
  }

  public async customerRegistrationComplete(options: EventsList['clevertap:registration_completed']): Promise<void> {
    await CleverTapQueue.send({ ...options, step: CleverTapEventEnum.CT_CUSTOMER_REGISTRATION_COMPLETE });
  }

  public async handleAddBannerCallback(options: EventsList['clevertap:add_banner_callback']): Promise<void> {
    await CleverTapWebhookQueue.send({ ...options, eventName: CleverTapWebhookEventEnum.BANNER_WEBHOOK });
  }

  public async handleComplimentaryOfferCallback(
    options: EventsList['clevertap:complimentary_offer_callback'],
  ): Promise<void> {
    await CleverTapWebhookQueue.send({ ...options, eventName: CleverTapWebhookEventEnum.COMPLIMENTARY_OFFER_WEBHOOK });
  }

  public async handleUpdateCustomerProfile(options: EventsList['clevertap:update_customer_profile']): Promise<void> {
    await CleverTapSbmQueue.send({ ...options, step: CleverTapSbmEventEnum.CT_UPDATE_PROFILE });
  }

  public async handleSbmJourneyStarted(options: EventsList['clevertap:sbm_journey_started']): Promise<void> {
    await CleverTapQueue.send({
      ...options,
      step: CleverTapEventEnum.CT_SPENSE_WEBHOOK,
      eventName: CleverTapEventEnum.CT_JOURNEY_STARTED,
    });
  }

  public async handleDcbSpenseJourneyStarted(
    options: EventsList['clevertap:dcb_spense_journey_started'],
  ): Promise<void> {
    await CleverTapQueue.send({
      ...options,
      step: CleverTapEventEnum.CT_DCB_SPENSE_WEBHOOK,
      eventName: CleverTapEventEnum.CT_DCB_JOURNEY_STARTED,
    });
  }

  public async handleButtonClicked(options: EventsList['clevertap:button_clicked']): Promise<void> {
    if (options.title === CleverTapTitleOptionsEnum.TODO_ACTION) {
      await CleverTapQueue.send({
        ...options,
        step: CleverTapEventEnum.CT_TODO_ACTION,
      });
    } else {
      await CleverTapQueue.send({
        ...options,
        step: CleverTapEventEnum.CT_BUTTON_CLICKED,
        eventName: CleverTapEventEnum.CT_BUTTON_CLICKED,
      });
    }
  }

  public async handleRblNovioEvents(options: EventsList['clevertap:rbl_novio']): Promise<void> {
    await CleverTapQueue.send({
      ...options,
      step: options.step,
    });
  }

  public async handleValuePackPaymentStatus(
    options: EventsList['clevertap:value_pack_payment_status_pg'],
  ): Promise<void> {
    await CleverTapQueue.send({
      ...options,
      step: CleverTapEventEnum.CT_VALUE_PACK_PAYMENT_STATUS_PG,
    });
  }

  public async handleValuePackAssignedStatus(
    options: EventsList['clevertap:value_pack_assigned_status_pg'],
  ): Promise<void> {
    await CleverTapQueue.send({
      ...options,
      step: CleverTapEventEnum.CT_VALUE_PACK_ASSIGNED_STATUS_PG,
    });
  }

  public async handleEmailCapture(options: EventsList['clevertap:email_capture']): Promise<void> {
    await CleverTapQueue.send({
      ...options,
      step:
        options.emailSource === EmailSourceEnum.GOOGLE
          ? CleverTapEventEnum.CT_GOOGLE_EMAIL_CAPTURE
          : CleverTapEventEnum.CT_MANUAL_EMAIL_CAPTURE,
    });
  }

  public async handleDcbSpenseEmailCapture(options: EventsList['clevertap:dcb_email_capture']): Promise<void> {
    await CleverTapQueue.send({
      ...options,
      step:
        options.emailSource === EmailSourceEnum.GOOGLE
          ? CleverTapEventEnum.CT_DCB_GOOGLE_EMAIL_CAPTURE
          : CleverTapEventEnum.CT_DCB_MANUAL_EMAIL_CAPTURE,
    });
  }

  public async handleAppLogin(options: EventsList['clevertap:app_login']): Promise<void> {
    await CleverTapQueue.send({ ...options, step: CleverTapEventEnum.APP_LOGIN });
  }

  public async handleBureauUpdate(options: EventsList['clevertap:bureau_update']): Promise<void> {
    await CleverTapQueue.send({ ...options, step: CleverTapEventEnum.CT_BUREAU_UPDATE });
  }

  public async handleSbmWelcomeOffer(options: EventsList['clevertap:welcome_offer']): Promise<void> {
    await CleverTapQueue.send(options);
  }

  public async handleSbmCumstomerLead(options: EventsList['clevertap:sbm_lead_source']): Promise<void> {
    await CleverTapQueue.send({ ...options });
  }

  public async handleDcbSpenseCumstomerLead(options: EventsList['clevertap:dcb_spense_lead_source']): Promise<void> {
    await CleverTapQueue.send({ ...options });
  }

  public async handleYesBankCumstomerLead(options: EventsList['clevertap:yes_bank_lead_source']): Promise<void> {
    await CleverTapQueue.send({ ...options });
  }

  public async handleIobCumstomerLead(options: EventsList['clevertap:iob_lead_source']): Promise<void> {
    await CleverTapQueue.send({ ...options });
  }

  public async handleSbmSmtCardClosureWithdrawal(
    options: EventsList['clevertap:sbm-smt-card-closure-withdrawal'],
  ): Promise<void> {
    await CleverTapQueue.send(options);
  }

  public async handleNovioCoinsBalance(options: EventsList['clevertap:novio_coins_balance']): Promise<void> {
    await CleverTapQueue.send({
      ...options,
      eventName: CleverTapEventEnum.CT_NOVIO_COINS_BALANCE,
    });
  }

  public async handleNovioCoinsRedeemed(options: EventsList['clevertap:novio_coins_redeemed']): Promise<void> {
    await CleverTapQueue.send({ ...options, eventName: CleverTapEventEnum.CT_NOVIO_COINS_REDEEMED });
  }

  public async handleNovioCoinsPaymentInitiate(
    options: EventsList['clevertap:novio_coins_payment_initiated'],
  ): Promise<void> {
    await CleverTapQueue.send({ ...options, eventName: CleverTapEventEnum.CT_NOVIO_COINS_PAYMENT_INITIATED });
  }

  public async handleNovioCoinsPaymentStatus(
    option: EventsList['clevertap:novio_coins_payment_status'],
  ): Promise<void> {
    await CleverTapQueue.send({
      ...option,
      eventName: CleverTapEventEnum.CT_NOVIO_COINS_PAYMENT_STATUS,
    });
  }

  public async handleNovioCoinsEligibleStatus(
    option: EventsList['clevertap:novio_coins_eligible_status'],
  ): Promise<void> {
    await CleverTapQueue.send({
      ...option,
      eventName: CleverTapEventEnum.CT_NOVIO_COINS_ELIGIBLE_STATUS,
    });
  }

  public async handleNovioCoinsPromotionalExpiration(
    option: EventsList['clevertap:novio_coins_promotional_expiration'],
  ): Promise<void> {
    await CleverTapQueue.send({
      ...option,
      eventName: CleverTapEventEnum.CT_NOVIO_COINS_PROMOTIONAL_EXPIRATION,
    });
  }

  public async handleNovioCoinsTotalExpired(option: EventsList['clevertap:novio_coins_total_expired']): Promise<void> {
    await CleverTapQueue.send({
      ...option,
      eventName: CleverTapEventEnum.CT_NOVIO_COINS_TOTAL_EXPIRED,
    });
  }

  public async handleNovioScorePaymentSuccess(options: EventsList['clevertap:ns_payment_success']): Promise<void> {
    await CleverTapQueue.send({ ...options, eventName: CleverTapEventEnum.CT_NOVIO_SCORE_PAYMENT_SUCCESS });
  }

  public async handleNsPaymentFailed(options: EventsList['clevertap:ns_payment_failed']): Promise<void> {
    await CleverTapQueue.send({ ...options, eventName: CleverTapEventEnum.CT_NOVIO_SCORE_PAYMENT_FAILED });
  }

  public async handleNsBureauRefresh(options: EventsList['clevertap:ns_bureau_refresh']): Promise<void> {
    await CleverTapQueue.send({ ...options, eventName: CleverTapEventEnum.CT_NOVIO_SCORE_BUREAU_REFRESH });
  }

  public async handleNsPlanPurchaseSuccess(options: EventsList['clevertap:ns_plan_purchase_success']): Promise<void> {
    await CleverTapQueue.send({ ...options, eventName: CleverTapEventEnum.CT_NOVIO_SCORE_PLAN_PURCHASE_SUCCESS });
  }

  public async handleOnboardingJourneySubmitOtp(options: EventsList['clevertap:onboarding_otp_submit']): Promise<void> {
    await CleverTapQueue.send({ ...options, step: CleverTapEventEnum.ONBOARDING_OTP_SUBMIT });
  }

  public async handleOnboardingJourneyStoreName(options: EventsList['clevertap:onbording_continue']): Promise<void> {
    await CleverTapQueue.send({ ...options, step: CleverTapEventEnum.ONBOARDING_CONTINUE });
  }

  public async handleRewardsSystemLimitReached(options: EventsList['clevertap:system-limit-reached']): Promise<void> {
    await CleverTapQueue.send({ ...options, step: CleverTapEventEnum.SYSTEM_LIMIT_REACHED });
  }

  public async handleEligibilityStatus(options: EventsList['clevertap:eligibility_status']): Promise<void> {
    await CleverTapQueue.send({ ...options, step: options.step });
  }

  public async handleYesNovioApplicationStatus(
    options: EventsList['clevertap:yes-novio-application-status'],
  ): Promise<void> {
    await CleverTapQueue.send({ ...options, step: options.step });
  }

  public async handleYesSimBindingSuccess(options: EventsList['clevertap:yes_sim_binding_success']): Promise<void> {
    await CleverTapQueue.send({ ...options, step: CleverTapEventEnum.YES_SIM_BINDING_SUCCESS });
  }

  public async handleYesBankingCreditCardActivateVirtualSuccess(
    options: EventsList['clevertap:yes_banking_credit_card_activate_virtual_success'],
  ): Promise<void> {
    await CleverTapQueue.send({
      ...options,
      step: CleverTapEventEnum.YES_BANKING_CREDIT_CARD_ACTIVATE_VIRTUAL_SUCCESS,
    });
  }

  public async handleYesBankingCreditCardActivateMastercardSuccess(
    options: EventsList['clevertap:yes_banking_credit_card_activate_mastercard_success'],
  ): Promise<void> {
    await CleverTapQueue.send({
      ...options,
      step: CleverTapEventEnum.YES_BANKING_CREDIT_CARD_ACTIVATE_MASTERCARD_SUCCESS,
    });
  }

  public async handleYesBankingCreditCardActivateRupaySuccess(
    options: EventsList['clevertap:yes_banking_credit_card_activate_rupay_success'],
  ): Promise<void> {
    await CleverTapQueue.send({
      ...options,
      step: CleverTapEventEnum.YES_BANKING_CREDIT_CARD_ACTIVATE_RUPAY_SUCCESS,
    });
  }

  public async handleSbmLeadWebResumeUrl(options: EventsList['clevertap:sbm_lead_web_resume_url']): Promise<void> {
    await CleverTapQueue.send({ ...options, step: CleverTapEventEnum.SBM_LEAD_WEB_RESUME_URL });
  }

  public async handleDcbLeadWebResumeUrl(options: EventsList['clevertap:dcb_lead_web_resume_url']): Promise<void> {
    await CleverTapQueue.send({ ...options, step: CleverTapEventEnum.DCB_LEAD_WEB_RESUME_URL });
  }

  public async handleOliveUpiEvent(options: EventsList['clevertap:olive_upi_event']): Promise<void> {
    await CleverTapQueue.send({ ...options, step: options.step });
  }

  public async handleCustomerUpiRegistered(options: EventsList['clevertap:customer_upi_registered']): Promise<void> {
    await CleverTapQueue.send({ ...options, step: CleverTapEventEnum.CUSTOMER_UPI_REGISTERED });
  }

  public async handleYesJourneyStart(options: EventsList['clevertap:yes_journey_start']): Promise<void> {
    await CleverTapQueue.send({ ...options, step: CleverTapEventEnum.YES_JOURNEY_START });
  }

  public async handleReferralSuccess(options: EventsList['clevertap:referral_success']): Promise<void> {
    await CleverTapQueue.send({ ...options, step: CleverTapEventEnum.REFERRAL_SUCCESS });
  }

  public async handleRefereeSuccess(options: EventsList['clevertap:referee_success']): Promise<void> {
    await CleverTapQueue.send({ ...options, step: CleverTapEventEnum.REFEREE_SUCCESS });
  }

  public async handleVisa2RupayOutstandingApiPaymentDone(
    options: EventsList['clevertap:sbm_visa2rupay_outstanding_payment_done'],
  ): Promise<void> {
    await CleverTapQueue.send({ ...options, step: CleverTapEventEnum.VISA2RUPAY_OUTSTANDING_API_PAYMENT_DONE });
  }

  public async handleVisa2RupayOutstandingApiPaymentPending(
    options: EventsList['clevertap:sbm_visa2rupay_outstanding_payment_pending'],
  ): Promise<void> {
    await CleverTapQueue.send({ ...options, step: CleverTapEventEnum.VISA2RUPAY_OUTSTANDING_API_PAYMENT_PENDING });
  }

  public async handleVisa2RupayJourneyStarted(
    options: EventsList['clevertap:sbm_visa2rupay_journey_started'],
  ): Promise<void> {
    await CleverTapQueue.send({ ...options, step: CleverTapEventEnum.VISA2RUPAY_JOURNEY_STARTED });
  }

  public async handleIobApiEvent(options: EventsList['clevertap:iob_api_event']): Promise<void> {
    await CleverTapQueue.send({
      ...options,
      step: options.step,
    });
  }

  public async handleAdvisorReassigned(options: EventsList['clevertap:advisor_reassigned']): Promise<void> {
    await CleverTapQueue.send({ ...options, step: options.step });
  }

  public async handleCardClosureRetentionSuccess(
    options: EventsList['clevertap:customer_card_closure_retention_success'],
  ): Promise<void> {
    await CleverTapQueue.send({ ...options, step: options.step });
  }

  public async handleSpendVoucherAssigned(options: EventsList['clevertap:spend_voucher_assigned']): Promise<void> {
    await CleverTapQueue.send({
      ...options,
      step: CleverTapEventEnum.CT_SPEND_VOUCHER_ASSIGNED,
    });
  }

  public async handleSpendVoucherClaimed(options: EventsList['clevertap:spend_voucher_claimed']): Promise<void> {
    await CleverTapQueue.send({
      ...options,
      step: CleverTapEventEnum.CT_SPEND_VOUCHER_CLAIMED,
    });
  }

  public async handleSbmHeadlessEvent(options: EventsList['clevertap:sbm_headless_event']): Promise<void> {
    await CleverTapQueue.send({ ...options, step: options.step });
  }

  public async handleTravelPromoCoinsEligibilityCheck(
    options: EventsList['clevertap:travel_promo_coins_eligibility_check'],
  ): Promise<void> {
    await CleverTapQueue.send({ ...options, step: options.step });
  }

  public async handleTravelPromoCoinsCredited(
    options: EventsList['clevertap:travel_promo_coins_credited'],
  ): Promise<void> {
    await CleverTapQueue.send({ ...options, step: options.step });
  }
}
