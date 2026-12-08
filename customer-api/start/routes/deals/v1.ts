import Route from '@ioc:Adonis/Core/Route';

Route.group(() => {
  Route.get('fetch-latest-deals', 'DealsController.fetchLatestDeals').as('fetch-latest-deals');
  Route.get('detail', 'DealsController.getDealDetails').as('deals.deals-detail');
  Route.get('calculate-discount', 'DealsController.getCalculatedDealDiscount').as('calculate-discount');
  Route.get('fetch-offer-description', 'DealsController.getDealDescription').as('fetch-offer-description');
  Route.get('recommendation', 'DealsController.getDealsRecommendation').as('recommendation');
  Route.get('bureau/address-suggestion', 'DealsController.getBureauAddress').as('bureau.address-suggestion');
  Route.get('get-cities', 'DealsController.getCities').as('get-cities');
  Route.get('share-deal', 'DealsController.shareDeal').as('share-deal');

  Route.group(() => {
    Route.get('', 'DealsController.getOnlineDeals').as('deals');
    Route.get('list', 'DealsController.getOnlineFilteredDeals').as('deals.getFilteredDeals');
    Route.get('filters', 'DealsController.getOnlineFilters').as('filters');
    Route.get('search', 'DealsController.searchOnlineDeals').as('deals.deal-search');
  }).as('online');

  Route.group(() => {
    Route.get('', 'DealsController.getOfflineDeals').as('deals');
    Route.get('list', 'DealsController.getOfflineFilteredDeals').as('deals.getFilteredDeals');
    Route.get('filters', 'DealsController.getOfflineFilters').as('filters');
    Route.get('search', 'DealsController.searchOfflineDeals').as('deals.deal-search');
  })
    .prefix('offline')
    .as('offline');
})
  .middleware(['auth', 'caseConverter'])
  .prefix('customer/v1/deals')
  .as('customer.v1.deals');
