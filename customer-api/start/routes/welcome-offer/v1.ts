import Route from '@ioc:Adonis/Core/Route';

Route.group(() => {
  Route.post('store', 'SbmCustomerWelcomeOfferController.storeSelectedWelcomeOffers').as('store');
  Route.get('current-state', 'SbmCustomerWelcomeOfferController.getCurrentScreenWithRedemptionDetails').as(
    'current-screen-redemption-details',
  );
  Route.get('redemption-details', 'SbmCustomerWelcomeOfferController.getOfferRedemptionDetails').as(
    'redemption-details',
  );
})
  .middleware(['auth', 'caseConverter'])
  .prefix('customer/v1/sbm/welcome-offers')
  .as('customer.v1.sbm.welcome-offers');
