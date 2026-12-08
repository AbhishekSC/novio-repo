import Route from '@ioc:Adonis/Core/Route';

Route.group(() => {
  Route.get('onboarding', 'AdminReportController.generateOnboardingReport').as('onboarding');
  Route.get('onboarding/logs', 'AdminReportController.fetchOnboardingReport').as('log.onboarding');

  Route.get('credit-score', 'AdminReportController.generateCreditScoreReport').as('creditScore');
  Route.get('credit-score/logs', 'AdminReportController.fetchCreditScoreReportLogs').as('log.credit-score');

  Route.get('credit-cards', 'AdminReportController.generateCreditCardsReport').as('credit-cards');
  Route.get('credit-cards/logs', 'AdminReportController.fetchCreditCardsReportLogs').as('log.credit-cards');

  Route.get('customer-listing', 'AdminReportController.generateCustomerListingReport').as('customerListing');
  Route.get('customer-listing/logs', 'AdminReportController.fetchCustomerListingReportLogs').as('log.customer-listing');

  Route.get('value-pack', 'AdminReportController.generateValuePacksReport').as('value-pack');
  Route.get('value-pack/logs', 'AdminReportController.fetchValuePacksReportLogs').as('log.value-pack');

  Route.get('customer-value-pack', 'AdminReportController.generateCustomerValuePacksReport').as('customer-value-pack');
  Route.get('customer-value-pack/logs', 'AdminReportController.fetchCustomerValuePacksReportLogs').as(
    'log.customer-value-pack',
  );

  Route.get('sbm-welcome-offers', 'AdminReportController.generateSbmCustomerWelcomeOfferReport').as(
    'sbm-welcome-offers',
  );
  Route.get('sbm-welcome-offers/logs', 'AdminReportController.fetchSbmCustomerWelcomeOfferReportLogs').as(
    'log.sbm-welcome-offers',
  );

  Route.get('spense-callback', 'AdminReportController.generateSpenseCallbackReport').as('spense-callback');
  Route.get('spense-callback/logs', 'AdminReportController.fetchSpenseCallbackReportLogs').as('log.spense-callback');

  Route.get('dcb-spense-callback', 'AdminReportController.generateDcbSpenseCallbackReport').as('dcb-spense-callback');
  Route.get('dcb-spense-callback/logs', 'AdminReportController.fetchDcbSpenseCallbackReportLogs').as(
    'log.dcb-spense-callback',
  );

  Route.get('customer-sbm-summary', 'AdminReportController.generateCustomerSbmSummaryReport').as(
    'customer-sbm-summary',
  );
  Route.get('customer-sbm-summary/logs', 'AdminReportController.fetchSbmCustomerSbmSummaryReportLogs').as(
    'log.customer-sbm-summary',
  );

  Route.get('customer-sbm-transaction-ledger', 'AdminReportController.generateCustomerSbmTransactionLedgerReport').as(
    'customer-sbm-transaction-ledger',
  );
  Route.get(
    'customer-sbm-transaction-ledger/logs',
    'AdminReportController.fetchSbmCustomerSbmTransactionLedgerReportLogs',
  ).as('log.customer-sbm-transaction-ledger');

  Route.get('customer-reward', 'AdminReportController.generateCustomerRewardsReport').as('customer-reward');
  Route.get('customer-reward/logs', 'AdminReportController.fetchCustomerRewardsReportLogs').as('log.customer-reward');

  Route.get('customer-dcb-summary', 'AdminReportController.generateCustomerDcbSummaryReport').as(
    'customer-dcb-summary',
  );
  Route.get('customer-dcb-summary/logs', 'AdminReportController.fetchCustomerDcbSummaryReportLogs').as(
    'log.customer-dcb-summary',
  );

  Route.get('customer-dcb-transaction-ledger', 'AdminReportController.generateCustomerDcbTransactionLedgerReport').as(
    'customer-dcb-transaction-ledger',
  );
  Route.get(
    'customer-dcb-transaction-ledger/logs',
    'AdminReportController.fetchCustomerDcbTransactionLedgerReportLogs',
  ).as('log.customer-dcb-transaction-ledger');

  Route.get('customer-lead-report', 'AdminReportController.generateLeadReport').as('customer-lead-report');
  Route.get('customer-lead-report/logs', 'AdminReportController.fetchLeadReportLogs').as('log.customer-lead-report');

  Route.get('refer-earn-report', 'AdminReportController.generateReferEarnReport').as('refer-earn-report');
  Route.get('refer-earn-report/logs', 'AdminReportController.fetchReferEarnReportLogs').as('log.refer-earn-report');

  Route.get('onarrival-report', 'AdminReportController.generateOnArrivalReport').as('onarrival-report');
  Route.get('onarrival-report/logs', 'AdminReportController.fetchOnArrivalReportLogs').as('log.onarrival-report');
})
  .middleware(['caseConverter', 'adminAuth'])
  .prefix('admin/v1/report')
  .as('admin.v1.report');
