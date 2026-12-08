import Event from '@ioc:Adonis/Core/Event';
import { MixPanelQueueOptions } from 'App/Queues/MixPanelQueue';

declare module '@ioc:Adonis/Core/Event' {
  interface EventsList {
    'mixpanel:rbl_novio': MixPanelQueueOptions;
    'mixpanel:sbm_journey_started': MixPanelQueueOptions;
    'mixpanel:dcb_spense_journey_started': MixPanelQueueOptions;
    'mixpanel:welcome_offer': MixPanelQueueOptions;
    'mixpanel:sbm_lead_source': MixPanelQueueOptions;
    'mixpanel:dcb_spense_lead_source': MixPanelQueueOptions;
    'mixpanel:yes_bank_lead_source': MixPanelQueueOptions;
    'mixpanel:iob_lead_source': MixPanelQueueOptions;
    'mixpanel:sim_binding_tracking': MixPanelQueueOptions;
    'mixpanel:dcb_spense_sim_binding_tracking': MixPanelQueueOptions;
    'mixpanel:sbm-smt-card-closure-withdrawal': MixPanelQueueOptions;
    'mixpanel:novio_coins_redeemed': MixPanelQueueOptions;
    'mixpanel:novio_coins_payment_initiated': MixPanelQueueOptions;
    'mixpanel:novio_coins_payment_status': MixPanelQueueOptions;
    'mixpanel:novio_coins_balance': MixPanelQueueOptions;
    'mixpanel:novio_coins_eligible_status': MixPanelQueueOptions;
    'mixpanel:novio_coins_promotional_expiration': MixPanelQueueOptions;
    'mixpanel:novio_coins_total_expired': MixPanelQueueOptions;
    'mixpanel:ns_payment_success': MixPanelQueueOptions;
    'mixpanel:ns_payment_failed': MixPanelQueueOptions;
    'mixpanel:ns_plan_purchase_success': MixPanelQueueOptions;
    'mixpanel:ns_bureau_refresh': MixPanelQueueOptions;
    'mixpanel:eligibility_status': MixPanelQueueOptions;
    'mixpanel:yes-novio-application-status': MixPanelQueueOptions;
    'mixpanel:yes_sim_binding_success': MixPanelQueueOptions;
    'mixpanel:yes_banking_credit_card_activate_virtual_success': MixPanelQueueOptions;
    'mixpanel:yes_banking_credit_card_activate_mastercard_success': MixPanelQueueOptions;
    'mixpanel:yes_banking_credit_card_activate_rupay_success': MixPanelQueueOptions;
    'mixpanel:olive_upi_event': MixPanelQueueOptions;
    'mixpanel:customer_upi_registered': MixPanelQueueOptions;
    'mixpanel:yes_journey_start': MixPanelQueueOptions;
    'mixpanel:referee_success': MixPanelQueueOptions;
    'mixpanel:referral_success': MixPanelQueueOptions;
    'mixpanel:sbm_visa2rupay_outstanding_payment_done': MixPanelQueueOptions;
    'mixpanel:sbm_visa2rupay_outstanding_payment_pending': MixPanelQueueOptions;
    'mixpanel:sbm_visa2rupay_journey_started': MixPanelQueueOptions;
    'mixpanel:iob_api_event': MixPanelQueueOptions;
    'mixpanel:advisor_reassigned': MixPanelQueueOptions;

    'mixpanel:customer_card_closure_retention_success': MixPanelQueueOptions;
    'mixpanel:spend_voucher_assigned': MixPanelQueueOptions;
    'mixpanel:spend_voucher_claimed': MixPanelQueueOptions;

    'mixpanel:sbm_headless_event': MixPanelQueueOptions;
    'mixpanel:travel_promo_coins_eligibility_check': MixPanelQueueOptions;
    'mixpanel:travel_promo_coins_credited': MixPanelQueueOptions;
  }
}

Event.on('mixpanel:rbl_novio', 'MixPanelListener.handleRblNovioEvents');
Event.on('mixpanel:sbm_journey_started', 'MixPanelListener.handleSbmJourneyStarted');
Event.on('mixpanel:dcb_spense_journey_started', 'MixPanelListener.handleDcbSpenseJourneyStarted');
Event.on('mixpanel:welcome_offer', 'MixPanelListener.handleSbmWelcomeOffer');
Event.on('mixpanel:sbm_lead_source', 'MixPanelListener.handleSbmCumstomerLead');
Event.on('mixpanel:dcb_spense_lead_source', 'MixPanelListener.handleDcbSpenseCumstomerLead');
Event.on('mixpanel:yes_bank_lead_source', 'MixPanelListener.handleYesBankCumstomerLead');
Event.on('mixpanel:iob_lead_source', 'MixPanelListener.handleIobCumstomerLead');
Event.on('mixpanel:novio_coins_redeemed', 'MixPanelListener.handleNovioCoinsRedeemed');
Event.on('mixpanel:novio_coins_payment_initiated', 'MixPanelListener.handleNovioCoinsPaymentInitiate');
Event.on('mixpanel:novio_coins_payment_status', 'MixPanelListener.handleNovioCoinsPaymentStatus');
Event.on('mixpanel:novio_coins_balance', 'MixPanelListener.handleNovioCoinsBalance');
Event.on('mixpanel:novio_coins_eligible_status', 'MixPanelListener.handleNovioCoinsEligibleStatus');
Event.on('mixpanel:novio_coins_promotional_expiration', 'MixPanelListener.handleNovioCoinsPromotionalExpiration');
Event.on('mixpanel:novio_coins_total_expired', 'MixPanelListener.handleNovioCoinsTotalExpired');
Event.on('mixpanel:ns_payment_success', 'MixPanelListener.handleNovioScorePaymentSuccess');
Event.on('mixpanel:ns_payment_failed', 'MixPanelListener.handleNsPaymentFailed');
Event.on('mixpanel:ns_plan_purchase_success', 'MixPanelListener.handleNsPlanPurchaseSuccess');
Event.on('mixpanel:ns_bureau_refresh', 'MixPanelListener.handleNsBureauRefresh');
Event.on('mixpanel:sim_binding_tracking', 'MixPanelListener.handleSimBindingTracking');
Event.on('mixpanel:dcb_spense_sim_binding_tracking', 'MixPanelListener.handleDcbSpenseSimBindingTracking');
Event.on('mixpanel:sbm-smt-card-closure-withdrawal', 'MixPanelListener.handleSbmSmtCardClosureWithdrawal');
Event.on('mixpanel:eligibility_status', 'MixPanelListener.handleEligibilityStatus');
Event.on('mixpanel:yes-novio-application-status', 'MixPanelListener.handleYesNovioApplicationStatus');
Event.on('mixpanel:yes_sim_binding_success', 'MixPanelListener.handleYesSimBindingSuccess');
Event.on(
  'mixpanel:yes_banking_credit_card_activate_virtual_success',
  'MixPanelListener.handleYesBankingCreditCardActivateVirtualSuccess',
);
Event.on(
  'mixpanel:yes_banking_credit_card_activate_mastercard_success',
  'MixPanelListener.handleYesBankingCreditCardActivateMastercardSuccess',
);
Event.on(
  'mixpanel:yes_banking_credit_card_activate_rupay_success',
  'MixPanelListener.handleYesBankingCreditCardActivateRupaySuccess',
);
Event.on('mixpanel:olive_upi_event', 'MixPanelListener.handleOliveUpiEvent');
Event.on('mixpanel:customer_upi_registered', 'MixPanelListener.handleCustomerUpiRegistered');
Event.on('mixpanel:yes_journey_start', 'MixPanelListener.handleYesJourneyStart');
Event.on('mixpanel:referee_success', 'MixPanelListener.handleRefereeSuccess');
Event.on('mixpanel:referral_success', 'MixPanelListener.handleReferralSuccess');
Event.on(
  'mixpanel:sbm_visa2rupay_outstanding_payment_done',
  'MixPanelListener.handleVisa2RupayOutstandingApiPaymentDone',
);
Event.on(
  'mixpanel:sbm_visa2rupay_outstanding_payment_pending',
  'MixPanelListener.handleVisa2RupayOutstandingApiPaymentPending',
);
Event.on('mixpanel:sbm_visa2rupay_journey_started', 'MixPanelListener.handleVisa2RupayJourneyStarted');
Event.on('mixpanel:iob_api_event', 'MixPanelListener.handleIobApiEvent');
Event.on('mixpanel:advisor_reassigned', 'MixPanelListener.handleAdvisorReassigned');

Event.on('mixpanel:customer_card_closure_retention_success', 'MixPanelListener.handleCardClosureRetentionSuccess');
Event.on('mixpanel:spend_voucher_assigned', 'MixPanelListener.handleSpendVoucherAssigned');
Event.on('mixpanel:spend_voucher_claimed', 'MixPanelListener.handleSpendVoucherClaimed');

Event.on('mixpanel:sbm_headless_event', 'MixPanelListener.handleSbmHeadlessEvent');
Event.on('mixpanel:travel_promo_coins_eligibility_check', 'MixPanelListener.handleTravelPromoCoinsEligibilityCheck');
Event.on('mixpanel:travel_promo_coins_credited', 'MixPanelListener.handleTravelPromoCoinsCredited');
