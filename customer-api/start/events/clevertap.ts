import Event from '@ioc:Adonis/Core/Event';
import { CleverTapQueueOptions } from 'App/Queues/CleverTapQueue';
import { ClevertapWebhookPayloadType } from 'App/Queues/CleverTapWebhookQueue';
import { SpenseJourneyTypeEnum } from 'Contracts/enums/SpenseCommon';

declare module '@ioc:Adonis/Core/Event' {
  interface EventsList {
    'clevertap:add_banner_callback': ClevertapWebhookPayloadType;
    'clevertap:complimentary_offer_callback': ClevertapWebhookPayloadType;
    'clevertap:sbm_journey_started': ClevertapWebhookPayloadType & {
      customerId: number;
      journeyType: SpenseJourneyTypeEnum;
      email: string;
    };
    'clevertap:dcb_spense_journey_started': ClevertapWebhookPayloadType & {
      customerId: number;
      journeyType: SpenseJourneyTypeEnum;
      email: string;
    };
    'clevertap:button_clicked': CleverTapQueueOptions;
    'clevertap:rbl_novio': CleverTapQueueOptions;
    'clevertap:sbm_lead_source': CleverTapQueueOptions;
    'clevertap:dcb_spense_lead_source': CleverTapQueueOptions;
    'clevertap:yes_bank_lead_source': CleverTapQueueOptions;
    'clevertap:iob_lead_source': CleverTapQueueOptions;
    'clevertap:welcome_offer': CleverTapQueueOptions;
    'clevertap:novio_coins_balance': CleverTapQueueOptions;
    'clevertap:novio_coins_payment_status': CleverTapQueueOptions;
    'clevertap:novio_coins_redeemed': CleverTapQueueOptions;
    'clevertap:novio_coins_payment_initiated': CleverTapQueueOptions;
    'clevertap:novio_coins_eligible_status': CleverTapQueueOptions;
    'clevertap:novio_coins_promotional_expiration': CleverTapQueueOptions;
    'clevertap:novio_coins_total_expired': CleverTapQueueOptions;
    'clevertap:ns_payment_success': CleverTapQueueOptions;
    'clevertap:ns_payment_failed': CleverTapQueueOptions;
    'clevertap:ns_plan_purchase_success': CleverTapQueueOptions;
    'clevertap:ns_bureau_refresh': CleverTapQueueOptions;
    'clevertap:sbm-smt-card-closure-withdrawal': CleverTapQueueOptions;
    'clevertap:system-limit-reached': CleverTapQueueOptions;
    'clevertap:yes-novio-application-status': CleverTapQueueOptions;
    'clevertap:yes_sim_binding_success': CleverTapQueueOptions;
    'clevertap:yes_banking_credit_card_activate_virtual_success': CleverTapQueueOptions;
    'clevertap:yes_banking_credit_card_activate_mastercard_success': CleverTapQueueOptions;
    'clevertap:yes_banking_credit_card_activate_rupay_success': CleverTapQueueOptions;
    'clevertap:sbm_lead_web_resume_url': CleverTapQueueOptions;
    'clevertap:dcb_lead_web_resume_url': CleverTapQueueOptions;
    'clevertap:olive_upi_event': CleverTapQueueOptions;
    'clevertap:customer_upi_registered': CleverTapQueueOptions;
    'clevertap:yes_journey_start': CleverTapQueueOptions;
    'clevertap:referee_success': CleverTapQueueOptions;
    'clevertap:referral_success': CleverTapQueueOptions;
    'clevertap:sbm_visa2rupay_outstanding_payment_done': CleverTapQueueOptions;
    'clevertap:sbm_visa2rupay_outstanding_payment_pending': CleverTapQueueOptions;
    'clevertap:sbm_visa2rupay_journey_started': CleverTapQueueOptions;
    'clevertap:iob_api_event': CleverTapQueueOptions;
    'clevertap:advisor_reassigned': CleverTapQueueOptions;

    'clevertap:customer_card_closure_retention_success': CleverTapQueueOptions;
    'clevertap:spend_voucher_assigned': CleverTapQueueOptions;
    'clevertap:spend_voucher_claimed': CleverTapQueueOptions;

    'clevertap:sbm_headless_event': CleverTapQueueOptions;
    'clevertap:travel_promo_coins_eligibility_check': CleverTapQueueOptions;
    'clevertap:travel_promo_coins_credited': CleverTapQueueOptions;
  }
}

Event.on('clevertap:add_banner_callback', 'CleverTapListener.handleAddBannerCallback');
Event.on('clevertap:complimentary_offer_callback', 'CleverTapListener.handleComplimentaryOfferCallback');
Event.on('clevertap:sbm_journey_started', 'CleverTapListener.handleSbmJourneyStarted');
Event.on('clevertap:button_clicked', 'CleverTapListener.handleButtonClicked');
Event.on('clevertap:rbl_novio', 'CleverTapListener.handleRblNovioEvents');
Event.on('clevertap:welcome_offer', 'CleverTapListener.handleSbmWelcomeOffer');
Event.on('clevertap:sbm_lead_source', 'CleverTapListener.handleSbmCumstomerLead');
Event.on('clevertap:dcb_spense_lead_source', 'CleverTapListener.handleDcbSpenseCumstomerLead');
Event.on('clevertap:yes_bank_lead_source', 'CleverTapListener.handleYesBankCumstomerLead');
Event.on('clevertap:iob_lead_source', 'CleverTapListener.handleIobCumstomerLead');
Event.on('clevertap:dcb_spense_journey_started', 'CleverTapListener.handleDcbSpenseJourneyStarted');
Event.on('clevertap:novio_coins_balance', 'CleverTapListener.handleNovioCoinsBalance');
Event.on('clevertap:novio_coins_payment_status', 'CleverTapListener.handleNovioCoinsPaymentStatus');
Event.on('clevertap:novio_coins_redeemed', 'CleverTapListener.handleNovioCoinsRedeemed');
Event.on('clevertap:novio_coins_payment_initiated', 'CleverTapListener.handleNovioCoinsPaymentInitiate');
Event.on('clevertap:novio_coins_eligible_status', 'CleverTapListener.handleNovioCoinsEligibleStatus');
Event.on('clevertap:novio_coins_promotional_expiration', 'CleverTapListener.handleNovioCoinsPromotionalExpiration');
Event.on('clevertap:novio_coins_total_expired', 'CleverTapListener.handleNovioCoinsTotalExpired');
Event.on('clevertap:ns_payment_success', 'CleverTapListener.handleNovioScorePaymentSuccess');
Event.on('clevertap:ns_payment_failed', 'CleverTapListener.handleNsPaymentFailed');
Event.on('clevertap:ns_plan_purchase_success', 'CleverTapListener.handleNsPlanPurchaseSuccess');
Event.on('clevertap:ns_bureau_refresh', 'CleverTapListener.handleNsBureauRefresh');
Event.on('clevertap:sbm-smt-card-closure-withdrawal', 'CleverTapListener.handleSbmSmtCardClosureWithdrawal');
Event.on('clevertap:system-limit-reached', 'CleverTapListener.handleRewardsSystemLimitReached');
Event.on('clevertap:yes-novio-application-status', 'CleverTapListener.handleYesNovioApplicationStatus');
Event.on('clevertap:yes_sim_binding_success', 'CleverTapListener.handleYesSimBindingSuccess');
Event.on(
  'clevertap:yes_banking_credit_card_activate_virtual_success',
  'CleverTapListener.handleYesBankingCreditCardActivateVirtualSuccess',
);
Event.on(
  'clevertap:yes_banking_credit_card_activate_mastercard_success',
  'CleverTapListener.handleYesBankingCreditCardActivateMastercardSuccess',
);
Event.on(
  'clevertap:yes_banking_credit_card_activate_rupay_success',
  'CleverTapListener.handleYesBankingCreditCardActivateRupaySuccess',
);
Event.on('clevertap:sbm_lead_web_resume_url', 'CleverTapListener.handleSbmLeadWebResumeUrl');
Event.on('clevertap:dcb_lead_web_resume_url', 'CleverTapListener.handleDcbLeadWebResumeUrl');
Event.on('clevertap:olive_upi_event', 'CleverTapListener.handleOliveUpiEvent');
Event.on('clevertap:customer_upi_registered', 'CleverTapListener.handleCustomerUpiRegistered');
Event.on('clevertap:yes_journey_start', 'CleverTapListener.handleYesJourneyStart');
Event.on('clevertap:referee_success', 'CleverTapListener.handleRefereeSuccess');
Event.on('clevertap:referral_success', 'CleverTapListener.handleReferralSuccess');
Event.on(
  'clevertap:sbm_visa2rupay_outstanding_payment_done',
  'CleverTapListener.handleVisa2RupayOutstandingApiPaymentDone',
);
Event.on(
  'clevertap:sbm_visa2rupay_outstanding_payment_pending',
  'CleverTapListener.handleVisa2RupayOutstandingApiPaymentPending',
);
Event.on('clevertap:sbm_visa2rupay_journey_started', 'CleverTapListener.handleVisa2RupayJourneyStarted');
Event.on('clevertap:iob_api_event', 'CleverTapListener.handleIobApiEvent');
Event.on('clevertap:advisor_reassigned', 'CleverTapListener.handleAdvisorReassigned');

Event.on('clevertap:customer_card_closure_retention_success', 'CleverTapListener.handleCardClosureRetentionSuccess');
Event.on('clevertap:spend_voucher_assigned', 'CleverTapListener.handleSpendVoucherAssigned');
Event.on('clevertap:spend_voucher_claimed', 'CleverTapListener.handleSpendVoucherClaimed');

Event.on('clevertap:sbm_headless_event', 'CleverTapListener.handleSbmHeadlessEvent');
Event.on('clevertap:travel_promo_coins_eligibility_check', 'CleverTapListener.handleTravelPromoCoinsEligibilityCheck');
Event.on('clevertap:travel_promo_coins_credited', 'CleverTapListener.handleTravelPromoCoinsCredited');
