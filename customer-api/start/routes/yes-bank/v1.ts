import Route from '@ioc:Adonis/Core/Route';

Route.group(() => {
  Route.group(() => {
    Route.get('status', 'YesBankSimBindingController.getSimBindingStatus').as('status');
    Route.post('store', 'YesBankSimBindingController.storeSimBindingStatus').as('store');
  })
    .prefix('sim-binding')
    .as('sim-binding');
  Route.group(() => {
    Route.get('status', 'YesBankSimBindingController.getConsentStatus').as('status');
    Route.post('store', 'YesBankSimBindingController.storeConsentStatus').as('store');
  })
    .prefix('consent')
    .as('consent');
  Route.post('log/store', 'YesBankSimBindingController.storeYesBankCustomerLogs').as('log.store');
  Route.post('fetch-mask-cc-numbers', 'YesBankController.fetchMaskCreditCardNumber').as('mask.cc.numbers');
  Route.post('fetch-cc-account-details', 'YesBankController.fetchCreditCardAccountDetails').as('cc.account.details');

  Route.post('fetch-short-cc-information', 'YesBankController.fetchShortCreditCardInformation').as(
    'short.cc.information',
  );
  Route.post('activate-cc', 'YesBankController.activateCreditCard').as('activate.cc');
  Route.post('fetch-cc-transactions-details', 'YesBankController.fetchCreditCardTransactionDetails').as(
    'cc.txn.details',
  );
  Route.post('fetch-cc-controls', 'YesBankController.fetchCreditCardControls').as('cc.controls');
  Route.post('fetch-cc-details', 'YesBankController.fetchCreditCardDetails').as('cc.details');
  Route.post('fetch-set-pin-reference-number', 'YesBankController.fetchSetPinRefNumber').as('set.pin.ref.number');
  Route.post('generate-cc-pin', 'YesBankController.generateCreditCardPin').as('generate.cc.pin');
  Route.post('set-cc-controls', 'YesBankController.setCreditCardControls').as('set.cc.controls');
  Route.get('banners', 'YesBankController.getYesBankBanners').as('banners');
  Route.get('redeem-reward', 'YesBankController.getRedeemRewardUrl').as('redeem-reward');
  Route.get('customer-account-details', 'YesBankController.getCustomerAccountDetails').as('customer.account.details');
  Route.get('transaction-categories', 'YesBankController.transactionCategories').as('transaction.categories');
  Route.get('customer-details', 'YesBankController.getCustomerDetails').as('customer-details');
})
  .middleware(['auth', 'caseConverter'])
  .prefix('customer/v1/yes-bank/')
  .as('customer.v1.yes-bank');
