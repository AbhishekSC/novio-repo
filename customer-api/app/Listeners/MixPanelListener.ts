import { EventsList } from '@ioc:Adonis/Core/Event';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import MixPanelQueue from 'App/Queues/MixPanelQueue';
import { EmailSourceEnum } from 'Contracts/enums/Customer';

export default class MixPanelListener {
  public async handleRblNovioEvents(options: EventsList['mixpanel:rbl_novio']): Promise<void> {
    await MixPanelQueue.send({
      ...options,
      step: options.step,
    });
  }

  public async handleSbmJourneyStarted(options: EventsList['mixpanel:sbm_journey_started']): Promise<void> {
    await MixPanelQueue.send({
      ...options,
      step: options.step,
      eventName: MixPanelEventsEnum.MP_JOURNEY_STARTED,
    });
  }

  public async handleDcbSpenseJourneyStarted(
    options: EventsList['mixpanel:dcb_spense_journey_started'],
  ): Promise<void> {
    await MixPanelQueue.send({
      ...options,
      step: options.step,
      eventName: MixPanelEventsEnum.MP_DCB_JOURNEY_STARTED,
    });
  }

  public async handleEmailCapture(options: EventsList['mixpanel:email_capture']): Promise<void> {
    await MixPanelQueue.send({
      ...options,
      step:
        options.emailSource === EmailSourceEnum.GOOGLE
          ? MixPanelEventsEnum.MP_GOOGLE_EMAIL_CAPTURE
          : MixPanelEventsEnum.MP_MANUAL_EMAIL_CAPTURE,
    });
  }

  public async handleDcbSpenseEmailCapture(options: EventsList['mixpanel:dcb_email_capture']): Promise<void> {
    await MixPanelQueue.send({
      ...options,
      step:
        options.emailSource === EmailSourceEnum.GOOGLE
          ? MixPanelEventsEnum.MP_DCB_GOOGLE_EMAIL_CAPTURE
          : MixPanelEventsEnum.MP_DCB_MANUAL_EMAIL_CAPTURE,
    });
  }

  public async customerRegistrationComplete(options: EventsList['mixpanel:registration_completed']): Promise<void> {
    await MixPanelQueue.send({
      ...options,
      step: MixPanelEventsEnum.MP_CUSTOMER_REGISTRATION_COMPLETE,
    });
  }

  public async handleSbmWelcomeOffer(options: EventsList['mixpanel:welcome_offer']): Promise<void> {
    await MixPanelQueue.send(options);
  }

  public async handleSbmCumstomerLead(options: EventsList['mixpanel:sbm_lead_source']): Promise<void> {
    await MixPanelQueue.send({ ...options });
  }

  public async handleDcbSpenseCumstomerLead(options: EventsList['mixpanel:dcb_spense_lead_source']): Promise<void> {
    await MixPanelQueue.send({ ...options });
  }

  public async handleYesBankCumstomerLead(options: EventsList['mixpanel:yes_bank_lead_source']): Promise<void> {
    await MixPanelQueue.send({ ...options });
  }

  public async handleIobCumstomerLead(options: EventsList['mixpanel:iob_lead_source']): Promise<void> {
    await MixPanelQueue.send({ ...options });
  }

  public async handleSimBindingTracking(options: EventsList['mixpanel:sim_binding_tracking']): Promise<void> {
    await MixPanelQueue.send({
      ...options,
      step: MixPanelEventsEnum.SIM_BINDING_TRACKING,
    });
  }

  public async handleDcbSpenseSimBindingTracking(
    options: EventsList['mixpanel:dcb_spense_sim_binding_tracking'],
  ): Promise<void> {
    await MixPanelQueue.send({
      ...options,
      step: MixPanelEventsEnum.DCB_SPENSE_SIM_BINDING_TRACKING,
    });
  }

  public async handleSbmSmtCardClosureWithdrawal(
    options: EventsList['mixpanel:sbm-smt-card-closure-withdrawal'],
  ): Promise<void> {
    await MixPanelQueue.send(options);
  }

  public async handleNovioCoinsRedeemed(options: EventsList['mixpanel:novio_coins_redeemed']): Promise<void> {
    await MixPanelQueue.send({ ...options, eventName: MixPanelEventsEnum.MP_NOVIO_COINS_REDEEMED });
  }

  public async handleNovioCoinsPaymentInitiate(
    options: EventsList['mixpanel:novio_coins_payment_initiated'],
  ): Promise<void> {
    await MixPanelQueue.send({ ...options, eventName: MixPanelEventsEnum.MP_NOVIO_COINS_PAYMENT_INITIATED });
  }

  public async handleNovioCoinsPaymentStatus(
    options: EventsList['mixpanel:novio_coins_payment_status'],
  ): Promise<void> {
    await MixPanelQueue.send({ ...options, eventName: MixPanelEventsEnum.MP_NOVIO_COINS_PAYMENT_STATUS });
  }

  public async handleNovioCoinsBalance(options: EventsList['mixpanel:novio_coins_balance']): Promise<void> {
    await MixPanelQueue.send({
      ...options,
      eventName: MixPanelEventsEnum.MP_NOVIO_COINS_BALANCE,
    });
  }

  public async handleNovioCoinsEligibleStatus(
    options: EventsList['mixpanel:novio_coins_eligible_status'],
  ): Promise<void> {
    await MixPanelQueue.send({
      ...options,
      eventName: MixPanelEventsEnum.MP_NOVIO_COINS_ELIGIBLE_STATUS,
    });
  }

  public async handleNovioCoinsPromotionalExpiration(
    options: EventsList['mixpanel:novio_coins_promotional_expiration'],
  ): Promise<void> {
    await MixPanelQueue.send({
      ...options,
      eventName: MixPanelEventsEnum.MP_NOVIO_COINS_PROMOTIONAL_EXPIRATION,
    });
  }

  public async handleNovioCoinsTotalExpired(options: EventsList['mixpanel:novio_coins_total_expired']): Promise<void> {
    await MixPanelQueue.send({
      ...options,
      eventName: MixPanelEventsEnum.MP_NOVIO_COINS_TOTAL_EXPIRED,
    });
  }

  public async handleNovioScorePaymentSuccess(options: EventsList['mixpanel:ns_payment_success']): Promise<void> {
    await MixPanelQueue.send({ ...options, eventName: MixPanelEventsEnum.MP_NOVIO_SCORE_PAYMENT_SUCCESS });
  }

  public async handleNsPaymentFailed(options: EventsList['mixpanel:ns_payment_failed']): Promise<void> {
    await MixPanelQueue.send({ ...options, eventName: MixPanelEventsEnum.MP_NOVIO_SCORE_PAYMENT_FAILED });
  }

  public async handleNsBureauRefresh(options: EventsList['mixpanel:ns_bureau_refresh']): Promise<void> {
    await MixPanelQueue.send({ ...options, eventName: MixPanelEventsEnum.MP_NOVIO_SCORE_BUREAU_REFRESH });
  }

  public async handleNsPlanPurchaseSuccess(options: EventsList['mixpanel:ns_plan_purchase_success']): Promise<void> {
    await MixPanelQueue.send({ ...options, eventName: MixPanelEventsEnum.MP_NOVIO_SCORE_PLAN_PURCHASE_SUCCESS });
  }

  public async handleOnboardingJourneySubmitOtp(options: EventsList['mixpanel:onboarding_otp_submit']): Promise<void> {
    await MixPanelQueue.send({ ...options, step: MixPanelEventsEnum.ONBOARDING_OTP_SUBMIT });
  }

  public async handleOnboardingJourneyStoreName(options: EventsList['mixpanel:onbording_continue']): Promise<void> {
    await MixPanelQueue.send({ ...options, step: MixPanelEventsEnum.ONBOARDING_CONTINUE });
  }

  public async handleRewardsSystemLimitReached(options: EventsList['mixpanel:system-limit-reached']): Promise<void> {
    await MixPanelQueue.send({ ...options, step: MixPanelEventsEnum.SYSTEM_LIMIT_REACHED });
  }

  public async handleEligibilityStatus(options: EventsList['mixpanel:eligibility_status']): Promise<void> {
    await MixPanelQueue.send({ ...options, step: options.step });
  }

  public async handleYesNovioApplicationStatus(
    options: EventsList['mixpanel:yes-novio-application-status'],
  ): Promise<void> {
    await MixPanelQueue.send({ ...options, step: options.step });
  }

  public async handleYesSimBindingSuccess(options: EventsList['mixpanel:yes_sim_binding_success']): Promise<void> {
    await MixPanelQueue.send({ ...options, step: MixPanelEventsEnum.YES_SIM_BINDING_SUCCESS });
  }

  public async handleYesBankingCreditCardActivateVirtualSuccess(
    options: EventsList['mixpanel:yes_banking_credit_card_activate_virtual_success'],
  ): Promise<void> {
    await MixPanelQueue.send({ ...options, step: MixPanelEventsEnum.YES_BANKING_CREDIT_CARD_ACTIVATE_VIRTUAL_SUCCESS });
  }

  public async handleYesBankingCreditCardActivateMastercardSuccess(
    options: EventsList['mixpanel:yes_banking_credit_card_activate_mastercard_success'],
  ): Promise<void> {
    await MixPanelQueue.send({
      ...options,
      step: MixPanelEventsEnum.YES_BANKING_CREDIT_CARD_ACTIVATE_MASTERCARD_SUCCESS,
    });
  }

  public async handleYesBankingCreditCardActivateRupaySuccess(
    options: EventsList['mixpanel:yes_banking_credit_card_activate_rupay_success'],
  ): Promise<void> {
    await MixPanelQueue.send({ ...options, step: MixPanelEventsEnum.YES_BANKING_CREDIT_CARD_ACTIVATE_RUPAY_SUCCESS });
  }

  public async handleOliveUpiEvent(options: EventsList['mixpanel:olive_upi_event']): Promise<void> {
    await MixPanelQueue.send({ ...options, step: options.step });
  }

  public async handleCustomerUpiRegistered(options: EventsList['mixpanel:customer_upi_registered']): Promise<void> {
    await MixPanelQueue.send({ ...options, step: MixPanelEventsEnum.CUSTOMER_UPI_REGISTERED });
  }

  public async handleYesJourneyStart(options: EventsList['mixpanel:yes_journey_start']): Promise<void> {
    await MixPanelQueue.send({ ...options, step: MixPanelEventsEnum.YES_JOURNEY_START });
  }

  public async handleRefereeSuccess(options: EventsList['mixpanel:referee_success']): Promise<void> {
    await MixPanelQueue.send({ ...options, step: MixPanelEventsEnum.REFEREE_SUCCESS });
  }

  public async handleReferralSuccess(options: EventsList['mixpanel:referral_success']): Promise<void> {
    await MixPanelQueue.send({ ...options, step: MixPanelEventsEnum.REFERRAL_SUCCESS });
  }

  public async handleVisa2RupayOutstandingApiPaymentDone(
    options: EventsList['mixpanel:sbm_visa2rupay_outstanding_payment_done'],
  ): Promise<void> {
    await MixPanelQueue.send({ ...options, step: MixPanelEventsEnum.VISA2RUPAY_OUTSTANDING_API_PAYMENT_DONE });
  }

  public async handleVisa2RupayOutstandingApiPaymentPending(
    options: EventsList['mixpanel:sbm_visa2rupay_outstanding_payment_pending'],
  ): Promise<void> {
    await MixPanelQueue.send({ ...options, step: MixPanelEventsEnum.VISA2RUPAY_OUTSTANDING_API_PAYMENT_PENDING });
  }

  public async handleVisa2RupayJourneyStarted(
    options: EventsList['mixpanel:sbm_visa2rupay_journey_started'],
  ): Promise<void> {
    await MixPanelQueue.send({ ...options, step: MixPanelEventsEnum.VISA2RUPAY_JOURNEY_STARTED });
  }

  public async handleIobApiEvent(options: EventsList['mixpanel:iob_api_event']): Promise<void> {
    await MixPanelQueue.send({
      ...options,
      step: options.step,
    });
  }

  public async handleAdvisorReassigned(options: EventsList['mixpanel:advisor_reassigned']): Promise<void> {
    await MixPanelQueue.send({ ...options, step: options.step });
  }

  public async handleCardClosureRetentionSuccess(
    options: EventsList['mixpanel:customer_card_closure_retention_success'],
  ): Promise<void> {
    await MixPanelQueue.send({ ...options, step: options.step });
  }

  public async handleSpendVoucherAssigned(options: EventsList['mixpanel:spend_voucher_assigned']): Promise<void> {
    await MixPanelQueue.send({
      ...options,
      step: MixPanelEventsEnum.MP_SPEND_VOUCHER_ASSIGNED,
    });
  }

  public async handleSpendVoucherClaimed(options: EventsList['mixpanel:spend_voucher_claimed']): Promise<void> {
    await MixPanelQueue.send({
      ...options,
      step: MixPanelEventsEnum.MP_SPEND_VOUCHER_CLAIMED,
    });
  }

  public async handleSbmHeadlessEvent(options: EventsList['mixpanel:sbm_headless_event']): Promise<void> {
    await MixPanelQueue.send({ ...options, step: options.step });
  }

  public async handleTravelPromoCoinsEligibilityCheck(
    options: EventsList['mixpanel:travel_promo_coins_eligibility_check'],
  ): Promise<void> {
    await MixPanelQueue.send({ ...options, step: options.step });
  }

  public async handleTravelPromoCoinsCredited(
    options: EventsList['mixpanel:travel_promo_coins_credited'],
  ): Promise<void> {
    await MixPanelQueue.send({ ...options, step: options.step });
  }
}
