import Route from '@ioc:Adonis/Core/Route';

Route.group(() => {
  Route.get('', 'OfferBannerController.getBanners').as('banner');
})
  .middleware(['auth', 'caseConverter'])
  .prefix('customer/v1/banner')
  .as('customer.v1.banner');
